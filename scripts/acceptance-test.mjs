#!/usr/bin/env node
/**
 * Kiểm thử nghiệm thu End-to-End (Acceptance Testing) cho Chợ Đồ Cũ TNU.
 * Bao phủ 9 nhóm kịch bản API/Realtime (kịch bản 10 chạy trên trình duyệt).
 *
 * Cách dùng:
 *   API_URL=https://tnu-market-backend.onrender.com node scripts/acceptance-test.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const requireFromFrontend = createRequire(path.join(ROOT_DIR, 'frontend', 'package.json'));
const requireFromBackend = createRequire(path.join(ROOT_DIR, 'backend', 'package.json'));
const { io } = requireFromFrontend('socket.io-client');
const { Client: PgClient } = requireFromBackend('pg');

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(path.join(ROOT_DIR, 'backend', '.env'));

const API_BASE = (process.env.API_URL || 'https://tnu-market-backend.onrender.com').replace(/\/+$/, '');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@tnu.edu.vn';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin123@';
const TS = Date.now();
const UNIQUE_TAG = `QATEST_${TS}`;

// Ảnh PNG 1x1 hợp lệ
const VALID_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const results = [];
const state = {
  adminToken: null,
  student1: null,
  student1Token: null,
  student2: null,
  student2Token: null,
  createdProductIds: [],
  createdReportIds: [],
  activeSockets: [],
};

function record(group, name, passed, detail = '') {
  results.push({ group, name, passed, detail });
  const icon = passed ? 'PASS' : 'FAIL';
  console.log(`[${icon}] (${group}) ${name}${detail ? ` — ${detail}` : ''}`);
}

async function api(method, endpoint, { token, body, formData, headers = {} } = {}) {
  const url = `${API_BASE}${endpoint}`;
  const reqHeaders = { ...headers };
  if (token) reqHeaders.Authorization = `Bearer ${token}`;
  let payload;
  if (formData) {
    payload = formData;
  } else if (body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(url, { method, headers: reqHeaders, body: payload });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, ok: res.ok, data, text, url };
}

function makeProductForm(overrides = {}, includeImage = true) {
  const fd = new FormData();
  const fields = {
    title: `Giáo trình C++ ${UNIQUE_TAG}`,
    price: '150000',
    category: 'Giáo trình/Sách',
    condition: 'Mới 90 - 95% (Ít dùng)',
    location: 'Quyết Thắng',
    campus: 'Đại học CNTT & TT (ICTU)',
    description: 'Sách dùng để kiểm thử nghiệm thu tự động, còn rất mới.',
    sellerPhone: '0987654321',
    showPhone: 'true',
    ...overrides,
  };
  for (const [k, v] of Object.entries(fields)) {
    if (v !== undefined && v !== null) {
      fd.append(k, String(v));
    }
  }
  if (includeImage) {
    const blob = new Blob([VALID_PNG_BUFFER], { type: 'image/png' });
    fd.append('images', blob, 'test-image.png');
  }
  return fd;
}

function connectSocket(token) {
  const socket = io(API_BASE, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: false,
    timeout: 10000,
  });
  state.activeSockets.push(socket);
  return socket;
}

function waitForEvent(socket, eventName, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(eventName, onEvent);
      reject(new Error(`Timeout chờ sự kiện ${eventName} (${timeoutMs}ms)`));
    }, timeoutMs);
    function onEvent(payload) {
      clearTimeout(timer);
      resolve(payload);
    }
    socket.once(eventName, onEvent);
  });
}

function isMaskedPhone(phone, realPhone = '0987654321') {
  if (!phone || typeof phone !== 'string') return false;
  if (phone.includes(realPhone)) return false;
  return phone.includes('*') && phone.startsWith(realPhone.slice(0, 4));
}

function short(data) {
  const s = typeof data === 'string' ? data : JSON.stringify(data);
  return s && s.length > 220 ? `${s.slice(0, 220)}...` : s;
}

async function setupAccounts() {
  console.log(`\n=== Khởi tạo phiên kiểm thử (${API_BASE}) | Tag: ${UNIQUE_TAG} ===`);

  const adminLogin = await api('POST', '/api/auth/login', {
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  if (!adminLogin.ok || !adminLogin.data?.accessToken) {
    throw new Error(`Không đăng nhập được Admin: ${adminLogin.status} ${short(adminLogin.data)}`);
  }
  state.adminToken = adminLogin.data.accessToken;
  console.log(`Đã đăng nhập Admin: ${ADMIN_EMAIL}`);

  const email1 = `qa.test.${TS}@ictu.edu.vn`;
  const reg1 = await api('POST', '/api/auth/register', {
    body: {
      email: email1,
      password: 'QaTest@1234',
      fullName: `QA Seller ${TS}`,
      phone: '0987654321',
      university: 'ICTU',
      area: 'Quyết Thắng',
    },
  });
  if (!reg1.ok || !reg1.data?.accessToken) {
    throw new Error(`Không tạo được student1: ${reg1.status} ${short(reg1.data)}`);
  }
  state.student1 = { ...reg1.data.user, password: 'QaTest@1234' };
  state.student1Token = reg1.data.accessToken;
  console.log(`Đã tạo Student 1 (chủ tin): ${email1} (${state.student1.id})`);

  const email2 = `qa.test2.${TS}@ictu.edu.vn`;
  const reg2 = await api('POST', '/api/auth/register', {
    body: {
      email: email2,
      password: 'QaTest@1234',
      fullName: `QA Buyer ${TS}`,
      phone: '0912345678',
      university: 'ICTU',
      area: 'Tân Thịnh',
    },
  });
  if (!reg2.ok || !reg2.data?.accessToken) {
    throw new Error(`Không tạo được student2: ${reg2.status} ${short(reg2.data)}`);
  }
  state.student2 = { ...reg2.data.user, password: 'QaTest@1234' };
  state.student2Token = reg2.data.accessToken;
  console.log(`Đã tạo Student 2 (người mua): ${email2} (${state.student2.id})\n`);
}

async function runGroup1() {
  const g = '1. Hạ tầng & Validation';

  const health = await api('GET', '/api/health');
  record(g, 'GET /api/health trả 200 OK', health.status === 200, `status=${health.status}`);

  const badUuid = await api('GET', '/api/products/not-a-uuid');
  record(g, 'GET /api/products/not-a-uuid trả 400 (ParseUUIDPipe)', badUuid.status === 400, `status=${badUuid.status} body=${short(badUuid.data)}`);

  const noImg = await api('POST', '/api/products', {
    token: state.student1Token,
    formData: makeProductForm({ title: `Thiếu ảnh ${UNIQUE_TAG}` }, false),
  });
  record(g, 'Đăng tin thiếu ảnh trả 400', noImg.status === 400, `status=${noImg.status} body=${short(noImg.data)}`);

  const blankTitle = await api('POST', '/api/products', {
    token: state.student1Token,
    formData: makeProductForm({ title: '   ' }, true),
  });
  record(g, 'Đăng tin tiêu đề toàn khoảng trắng trả 400', blankTitle.status === 400, `status=${blankTitle.status} body=${short(blankTitle.data)}`);

  const negPrice = await api('POST', '/api/products', {
    token: state.student1Token,
    formData: makeProductForm({ price: '-5000' }, true),
  });
  record(g, 'Đăng tin giá âm -5000 trả 400', negPrice.status === 400, `status=${negPrice.status} body=${short(negPrice.data)}`);

  const injectFd = makeProductForm({
    title: `Chèn field nội bộ ${UNIQUE_TAG}`,
    status: 'Đã bán',
    appealStatus: 'pending',
    sellerName: 'Fake',
  }, true);
  const injected = await api('POST', '/api/products', {
    token: state.student1Token,
    formData: injectFd,
  });
  if (injected.ok && injected.data?.id) {
    state.createdProductIds.push(injected.data.id);
    const p = injected.data;
    const ok = p.status === 'Đang bán' && p.sellerName === state.student1.fullName && p.appealStatus !== 'pending';
    record(g, 'Chèn trường nội bộ (status/appealStatus/sellerName) bị bỏ qua', ok, `status=${p.status}, sellerName=${p.sellerName}, appealStatus=${p.appealStatus}`);
  } else if (injected.status === 400) {
    record(g, 'Chèn trường nội bộ bị chặn 400', true, `status=400 body=${short(injected.data)}`);
  } else {
    record(g, 'Chèn trường nội bộ (status/appealStatus/sellerName)', false, `status=${injected.status} body=${short(injected.data)}`);
  }
}

async function runGroup2() {
  const g = '2. Bảo mật AI Guard & Guest Session';

  const sp = await api('POST', '/api/ai/suggest-price', { body: { title: 'Laptop' } });
  record(g, 'POST /api/ai/suggest-price không JWT trả 401', sp.status === 401, `status=${sp.status}`);

  const ap = await api('POST', '/api/ai/analyze-product', { body: { title: 'Laptop' } });
  record(g, 'POST /api/ai/analyze-product không JWT trả 401', ap.status === 401, `status=${ap.status}`);

  const guestChat = await api('POST', '/api/ai/chat', { body: { message: 'Xin chào', sessionId: '123' } });
  record(g, 'Chatbot AI khách với sessionId="123" trả 400', guestChat.status === 400, `status=${guestChat.status} body=${short(guestChat.data)}`);
}

async function createMainTestProduct() {
  // Lấy danh mục/trường hợp lệ từ /api/meta nếu có
  const [cats, campuses] = await Promise.all([
    api('GET', '/api/meta/categories'),
    api('GET', '/api/meta/campuses'),
  ]);
  const catName = Array.isArray(cats.data) && cats.data.length > 0 ? cats.data[0].name : 'Giáo trình/Sách';
  const campusName = Array.isArray(campuses.data) && campuses.data.length > 0 ? campuses.data[0].name : 'Đại học CNTT & TT (ICTU)';

  const res = await api('POST', '/api/products', {
    token: state.student1Token,
    formData: makeProductForm({
      title: `MainQA ${UNIQUE_TAG}`,
      category: catName,
      campus: campusName,
      price: '150000',
      location: 'Quyết Thắng',
      condition: 'Mới 90 - 95% (Ít dùng)',
      sellerPhone: '0987654321',
      showPhone: 'true',
    }, true),
  });
  if (!res.ok || !res.data?.id) {
    throw new Error(`Không tạo được tin test chính: ${res.status} ${short(res.data)}`);
  }
  state.createdProductIds.push(res.data.id);
  return { product: res.data, category: catName, campus: campusName };
}

async function runGroup3(product) {
  const g = '3. Bảo mật SĐT (Privacy by Design)';
  const q = encodeURIComponent(`MainQA ${UNIQUE_TAG}`);

  const guestList = await api('GET', `/api/products?search=${q}`);
  const guestItem = guestList.data?.items?.find((i) => i.id === product.id);
  record(g, 'Khách vãng lai - list: SĐT bị che', isMaskedPhone(guestItem?.sellerPhone), `sellerPhone=${guestItem?.sellerPhone}`);

  const guestDetail = await api('GET', `/api/products/${product.id}`);
  record(g, 'Khách vãng lai - detail: SĐT bị che', isMaskedPhone(guestDetail.data?.sellerPhone), `sellerPhone=${guestDetail.data?.sellerPhone}`);

  const svList = await api('GET', `/api/products?search=${q}`, { token: state.student2Token });
  const svItem = svList.data?.items?.find((i) => i.id === product.id);
  record(g, 'Sinh viên đã đăng nhập - list: SĐT bị che (chống scrape)', isMaskedPhone(svItem?.sellerPhone), `sellerPhone=${svItem?.sellerPhone}`);

  const svDetail = await api('GET', `/api/products/${product.id}`, { token: state.student2Token });
  record(g, 'Sinh viên đã đăng nhập - detail: trả SĐT đầy đủ', svDetail.data?.sellerPhone === '0987654321', `sellerPhone=${svDetail.data?.sellerPhone}`);

  const adminList = await api('GET', `/api/products?search=${q}`, { token: state.adminToken });
  const adminItem = adminList.data?.items?.find((i) => i.id === product.id);
  record(g, 'Admin - list: SĐT bị che', isMaskedPhone(adminItem?.sellerPhone), `sellerPhone=${adminItem?.sellerPhone}`);

  const adminDetail = await api('GET', `/api/products/${product.id}`, { token: state.adminToken });
  record(g, 'Admin - detail: SĐT bị che', isMaskedPhone(adminDetail.data?.sellerPhone), `sellerPhone=${adminDetail.data?.sellerPhone}`);
}

async function runGroup4(product) {
  const g = '4. RBAC (StudentOnlyGuard) & Self-Actions';

  const aPost = await api('POST', '/api/products', { token: state.adminToken, formData: makeProductForm({}, true) });
  record(g, 'Admin POST /api/products trả 403', aPost.status === 403, `status=${aPost.status}`);

  const aFav = await api('POST', `/api/favorites/${product.id}/toggle`, { token: state.adminToken });
  record(g, 'Admin POST /api/favorites/:id/toggle trả 403', aFav.status === 403, `status=${aFav.status}`);

  const aChat = await api('POST', '/api/chat/conversations', { token: state.adminToken, body: { productId: product.id } });
  record(g, 'Admin POST /api/chat/conversations trả 403', aChat.status === 403, `status=${aChat.status}`);

  const aVerify = await api('POST', '/api/auth/verify-student', { token: state.adminToken });
  record(g, 'Admin POST /api/auth/verify-student trả 403', aVerify.status === 403, `status=${aVerify.status}`);

  const selfFav = await api('POST', `/api/favorites/${product.id}/toggle`, { token: state.student1Token });
  record(g, 'Chủ tin tự lưu tin của mình trả 400', selfFav.status === 400, `status=${selfFav.status} body=${short(selfFav.data)}`);

  const selfChat = await api('POST', '/api/chat/conversations', { token: state.student1Token, body: { productId: product.id } });
  record(g, 'Chủ tin tự mở phòng chat với chính mình trả 400', selfChat.status === 400, `status=${selfChat.status} body=${short(selfChat.data)}`);
}

async function runGroup5(product) {
  const g = '5. Bộ lọc đa tiêu chí & Hero Banner';

  const base = await api('GET', '/api/products');
  const baselineCount = base.data?.totalActiveMarketCount;

  const params = new URLSearchParams({
    area: 'Quyết Thắng',
    condition: 'Mới 90 - 95% (Ít dùng)',
    minPrice: '100000',
    maxPrice: '200000',
  });
  const filtered = await api('GET', `/api/products?${params.toString()}`);
  const items = filtered.data?.items || [];
  const allMatchPrice = items.every((i) => Number(i.price) >= 100000 && Number(i.price) <= 200000);
  const allMatchArea = items.every((i) => String(i.location || '').toLowerCase().includes('quyết thắng'));
  const hasTestProduct = items.some((i) => i.id === product.id);
  record(
    g,
    'Lọc kết hợp area + condition + minPrice + maxPrice khớp',
    filtered.ok && allMatchPrice && allMatchArea && hasTestProduct,
    `count=${items.length}, hasTest=${hasTestProduct}, matchPrice=${allMatchPrice}, matchArea=${allMatchArea}`,
  );

  const emptySearch = await api('GET', '/api/products?search=khong_ton_tai_qa_xyz_999999');
  const countStable =
    typeof baselineCount === 'number' &&
    filtered.data?.totalActiveMarketCount === baselineCount &&
    emptySearch.data?.totalActiveMarketCount === baselineCount;
  record(
    g,
    'totalActiveMarketCount không đổi khi lọc/tìm kiếm',
    countStable,
    `baseline=${baselineCount}, filtered=${filtered.data?.totalActiveMarketCount}, emptySearch=${emptySearch.data?.totalActiveMarketCount}`,
  );
}

async function runGroup6(product) {
  const g = '6. Vòng đời Đã giữ chỗ & Ảnh trong Chat 1-1';

  const hold = await api('PATCH', `/api/products/${product.id}/status`, {
    token: state.student1Token,
    body: { status: 'Đã giữ chỗ' },
  });
  record(g, 'Đổi trạng thái Đang bán -> Đã giữ chỗ (200)', hold.status === 200 && hold.data?.status === 'Đã giữ chỗ', `status=${hold.status}, newStatus=${hold.data?.status}`);

  const back = await api('PATCH', `/api/products/${product.id}/status`, {
    token: state.student1Token,
    body: { status: 'Đang bán' },
  });
  record(g, 'Đổi trạng thái Đã giữ chỗ -> Đang bán (200)', back.status === 200 && back.data?.status === 'Đang bán', `status=${back.status}, newStatus=${back.data?.status}`);

  const conv = await api('POST', '/api/chat/conversations', {
    token: state.student2Token,
    body: { productId: product.id },
  });
  const convId = conv.data?.id;
  if (!conv.ok || !convId) {
    record(g, 'Student 2 tạo hội thoại chat & gửi ảnh', false, `createConv status=${conv.status} body=${short(conv.data)}`);
    return;
  }

  const fd = new FormData();
  fd.append('content', 'Ảnh test QA');
  fd.append('image', new Blob([VALID_PNG_BUFFER], { type: 'image/png' }), 'chat-test.png');
  const msg = await api('POST', `/api/chat/conversations/${convId}/messages`, {
    token: state.student2Token,
    formData: fd,
  });
  const imageUrl = msg.data?.imageUrl;
  let imgAccessible = false;
  let imgStatus = null;
  if (imageUrl && typeof imageUrl === 'string') {
    const fullUrl = imageUrl.startsWith('http') ? imageUrl : `${API_BASE}${imageUrl}`;
    const imgRes = await fetch(fullUrl);
    imgStatus = imgRes.status;
    imgAccessible = imgRes.ok;
  }
  record(
    g,
    'Student 2 gửi ảnh trong Chat 1-1 & imageUrl truy cập được',
    msg.ok && Boolean(imageUrl) && imgAccessible,
    `msgStatus=${msg.status}, imageUrl=${imageUrl ? 'OK' : 'MISSING'}, imgFetch=${imgStatus}`,
  );
}

async function runGroup7(product) {
  const g = '7. Kiểm duyệt, Khôi phục, Báo cáo & Realtime';
  const q = encodeURIComponent(`MainQA ${UNIQUE_TAG}`);

  // Student 2 lưu tin trước
  await api('POST', `/api/favorites/${product.id}/toggle`, { token: state.student2Token });

  // Mở Socket.IO cho chủ tin
  const ownerSocket = connectSocket(state.student1Token);
  let socketConnected = false;
  try {
    await waitForEvent(ownerSocket, 'connect', 10000);
    socketConnected = true;
    // Đợi ngắn để server join room user:<id>
    await new Promise((r) => setTimeout(r, 400));
  } catch (err) {
    record(g, 'Kết nối Socket.IO cho chủ tin', false, err.message);
  }

  const modEventPromise = socketConnected
    ? waitForEvent(ownerSocket, 'moderation_updated', 8000).catch((e) => ({ _error: e.message }))
    : Promise.resolve({ _error: 'Socket chưa kết nối' });

  const hideRes = await api('PATCH', `/api/products/admin/${product.id}/moderate`, {
    token: state.adminToken,
    body: { status: 'hidden', reason: 'QA test ẩn tin vi phạm' },
  });
  const modEvent = await modEventPromise;
  record(g, 'Admin ẩn tin (hidden) & chủ tin nhận realtime moderation_updated', hideRes.ok && !modEvent?._error, `hideStatus=${hideRes.status}, event=${short(modEvent)}`);

  const listAfterHide = await api('GET', `/api/products?search=${q}`);
  const favAfterHide = await api('GET', '/api/favorites', { token: state.student2Token });
  const inList = (listAfterHide.data?.items || []).some((i) => i.id === product.id);
  const favItems = Array.isArray(favAfterHide.data) ? favAfterHide.data : (favAfterHide.data?.items || []);
  const inFav = favItems.some((i) => i.id === product.id || i.productId === product.id || i.product?.id === product.id);
  record(g, 'Tin ẩn biến mất khỏi GET /api/products và GET /api/favorites', !inList && !inFav, `inList=${inList}, inFav=${inFav}`);

  const editHidden = await api('PATCH', `/api/products/${product.id}`, {
    token: state.student1Token,
    body: { title: `Sửa lúc ẩn ${UNIQUE_TAG}` },
  });
  const statusHidden = await api('PATCH', `/api/products/${product.id}/status`, {
    token: state.student1Token,
    body: { status: 'Đã giữ chỗ' },
  });
  record(
    g,
    'Chủ tin bị chặn sửa/đổi trạng thái tin đang ẩn (403/400)',
    [400, 403].includes(editHidden.status) && [400, 403].includes(statusHidden.status),
    `edit=${editHidden.status}, status=${statusHidden.status}`,
  );

  const adminAll = await api('GET', '/api/products/admin/all', { token: state.adminToken });
  const adminAllItems = Array.isArray(adminAll.data) ? adminAll.data : (adminAll.data?.items || []);
  const inAdminAll = adminAllItems.some((i) => i.id === product.id);
  record(g, 'Admin GET /api/products/admin/all vẫn thấy tin đang ẩn', adminAll.ok && inAdminAll, `status=${adminAll.status}, found=${inAdminAll}`);

  // Gửi kháng cáo để kiểm tra tự đóng sang approved khi khôi phục
  const appealRes = await api('POST', `/api/products/${product.id}/appeal`, {
    token: state.student1Token,
    body: { reason: 'Đây là kháng cáo kiểm thử tự động hợp lệ cho tin test.' },
  });
  const appealOk = appealRes.ok && appealRes.data?.appealStatus === 'pending';

  const approveRes = await api('PATCH', `/api/products/admin/${product.id}/moderate`, {
    token: state.adminToken,
    body: { status: 'approved' },
  });
  const listAfterApprove = await api('GET', `/api/products?search=${q}`);
  const backInList = (listAfterApprove.data?.items || []).some((i) => i.id === product.id);
  const restored = approveRes.data || {};
  record(
    g,
    'Admin khôi phục tin: hiện lại, moderationReason=null, tự đóng appeal->approved',
    approveRes.ok && backInList && restored.moderationReason === null && (!appealOk || restored.appealStatus === 'approved'),
    `approveStatus=${approveRes.status}, backInList=${backInList}, reason=${restored.moderationReason}, appealSent=${appealOk}, appealStatus=${restored.appealStatus}`,
  );

  // Báo cáo vi phạm
  const rep1 = await api('POST', `/api/products/${product.id}/report`, {
    token: state.student2Token,
    body: { reason: 'QA test report', details: 'Kiểm thử báo cáo vi phạm' },
  });
  const reportId = rep1.data?.id;
  if (reportId) state.createdReportIds.push(reportId);

  const rep2 = await api('POST', `/api/products/${product.id}/report`, {
    token: state.student2Token,
    body: { reason: 'QA test report dup' },
  });
  record(g, 'Gửi báo cáo & chặn gửi trùng lần 2 (400)', rep1.ok && Boolean(reportId) && rep2.status === 400, `rep1=${rep1.status}, rep2=${rep2.status}`);

  if (reportId) {
    const dismiss = await api('PATCH', `/api/products/admin/reports/${reportId}`, {
      token: state.adminToken,
      body: { action: 'dismiss' },
    });
    const reopen = await api('PATCH', `/api/products/admin/reports/${reportId}`, {
      token: state.adminToken,
      body: { action: 'reopen' },
    });
    record(
      g,
      'Admin dismiss rồi reopen báo cáo về pending',
      dismiss.ok && reopen.ok && reopen.data?.status === 'pending',
      `dismiss=${dismiss.status} (${dismiss.data?.status}), reopen=${reopen.status} (${reopen.data?.status})`,
    );
  } else {
    record(g, 'Admin dismiss rồi reopen báo cáo về pending', false, 'Không có reportId');
  }

  return ownerSocket;
}

async function runGroup8(product, ownerSocket) {
  const g = '8. Khóa tài khoản triệt để (P0 Ban User)';
  const q = encodeURIComponent(`MainQA ${UNIQUE_TAG}`);

  const banRes = await api('PATCH', `/api/auth/admin/users/${state.student1.id}/ban`, {
    token: state.adminToken,
    body: { isBanned: true, banReason: 'QA test khóa tài khoản' },
  });
  if (!banRes.ok) {
    record(g, 'Admin khóa tài khoản test', false, `status=${banRes.status} body=${short(banRes.data)}`);
    return;
  }

  const meWithOldJwt = await api('GET', '/api/auth/me', { token: state.student1Token });
  record(g, 'JWT cũ gọi GET /api/auth/me bị chặn (403/401)', [401, 403].includes(meWithOldJwt.status), `status=${meWithOldJwt.status} body=${short(meWithOldJwt.data)}`);

  const relogin = await api('POST', '/api/auth/login', {
    body: { email: state.student1.email, password: state.student1.password },
  });
  record(g, 'Đăng nhập lại khi bị khóa bị chặn 403', relogin.status === 403, `status=${relogin.status} body=${short(relogin.data)}`);

  // Kiểm tra kết nối Socket.IO mới bị từ chối/ngắt
  const bannedSocket = connectSocket(state.student1Token);
  let socketRejected = false;
  let rejectReason = '';
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      rejectReason = 'Vẫn giữ kết nối sau 4s';
      resolve();
    }, 4000);
    bannedSocket.once('disconnect', (reason) => {
      clearTimeout(timer);
      socketRejected = true;
      rejectReason = `disconnect: ${reason}`;
      resolve();
    });
    bannedSocket.once('connect_error', (err) => {
      clearTimeout(timer);
      socketRejected = true;
      rejectReason = `connect_error: ${err.message}`;
      resolve();
    });
  });
  record(g, 'Socket.IO với JWT của user bị khóa bị từ chối/ngắt kết nối', socketRejected, rejectReason);

  const listWhenBanned = await api('GET', `/api/products?search=${q}`);
  const hiddenWhenBanned = !(listWhenBanned.data?.items || []).some((i) => i.id === product.id);
  record(g, 'Tin đăng của user bị khóa biến mất khỏi GET /api/products', hiddenWhenBanned, `found=${!hiddenWhenBanned}`);

  const unbanRes = await api('PATCH', `/api/auth/admin/users/${state.student1.id}/ban`, {
    token: state.adminToken,
    body: { isBanned: false },
  });
  const loginAfterUnban = await api('POST', '/api/auth/login', {
    body: { email: state.student1.email, password: state.student1.password },
  });
  if (loginAfterUnban.ok && loginAfterUnban.data?.accessToken) {
    state.student1Token = loginAfterUnban.data.accessToken;
  }
  const listAfterUnban = await api('GET', `/api/products?search=${q}`);
  const backAfterUnban = (listAfterUnban.data?.items || []).some((i) => i.id === product.id);
  record(
    g,
    'Admin mở khóa -> đăng nhập lại OK & tin hiển thị lại',
    unbanRes.ok && loginAfterUnban.ok && backAfterUnban,
    `unban=${unbanRes.status}, login=${loginAfterUnban.status}, backInList=${backAfterUnban}`,
  );
}

async function runGroup9(usedCategoryName, usedCampusName) {
  const g = '9. Toàn vẹn Danh mục/Trường & Thống kê Admin';

  const cats = await api('GET', '/api/admin/categories', { token: state.adminToken });
  const catList = Array.isArray(cats.data) ? cats.data : [];
  const usedCat = catList.find((c) => c.name === usedCategoryName);
  if (usedCat) {
    const delCat = await api('DELETE', `/api/admin/categories/${usedCat.id}`, { token: state.adminToken });
    record(g, `Xóa danh mục đang dùng ("${usedCategoryName}") trả 409 Conflict`, delCat.status === 409, `status=${delCat.status} body=${short(delCat.data)}`);
  } else {
    record(g, 'Xóa danh mục đang dùng trả 409 Conflict', false, `Không tìm thấy danh mục "${usedCategoryName}"`);
  }

  const campuses = await api('GET', '/api/admin/campuses', { token: state.adminToken });
  const campusList = Array.isArray(campuses.data) ? campuses.data : [];
  const usedCampus = campusList.find((c) => c.name === usedCampusName);
  if (usedCampus) {
    const delCampus = await api('DELETE', `/api/admin/campuses/${usedCampus.id}`, { token: state.adminToken });
    record(g, `Xóa trường/cơ sở đang dùng ("${usedCampusName}") trả 409 Conflict`, delCampus.status === 409, `status=${delCampus.status} body=${short(delCampus.data)}`);
  } else {
    record(g, 'Xóa trường/cơ sở đang dùng trả 409 Conflict', false, `Không tìm thấy trường "${usedCampusName}"`);
  }

  const stats = await api('GET', '/api/admin/stats', { token: state.adminToken });
  const validStats = stats.status === 200 && stats.data && typeof stats.data === 'object' && Object.keys(stats.data).length > 0;
  record(g, 'GET /api/admin/stats trả 200 OK & dữ liệu hợp lệ', validStats, `status=${stats.status}, keys=${stats.data ? Object.keys(stats.data).slice(0, 6).join(',') : 'none'}`);
}

async function cleanup() {
  console.log('\n=== Dọn dẹp dữ liệu kiểm thử ===');
  for (const s of state.activeSockets) {
    try {
      s.disconnect();
    } catch {}
  }

  // 1. Đảm bảo mở khóa student1
  if (state.adminToken && state.student1?.id) {
    const r = await api('PATCH', `/api/auth/admin/users/${state.student1.id}/ban`, {
      token: state.adminToken,
      body: { isBanned: false },
    });
    console.log(`- Unban student1: ${r.status}`);
  }

  // 2. Xóa mọi tin đăng đã tạo qua API Admin
  for (const pid of state.createdProductIds) {
    if (state.adminToken) {
      const r = await api('DELETE', `/api/products/admin/${pid}`, { token: state.adminToken });
      console.log(`- Delete product ${pid}: ${r.status}`);
    }
  }

  // 3. Dọn sạch tài khoản test & bản ghi liên quan (reports/favorites/messages/conversations/users) trên Supabase DB
  const userIds = [state.student1?.id, state.student2?.id].filter(Boolean);
  if (process.env.DATABASE_URL && userIds.length > 0) {
    const client = new PgClient({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    });
    try {
      await client.connect();
      const delReports = await client.query(
        `DELETE FROM reports WHERE "reporterId"::text = ANY($1::text[]) OR "productId"::text = ANY($2::text[])`,
        [userIds, state.createdProductIds],
      );
      const delMsgs = await client.query(
        `DELETE FROM messages WHERE "senderId"::text = ANY($1::text[]) OR "conversationId"::text IN (SELECT id::text FROM conversations WHERE "buyerId"::text = ANY($1::text[]) OR "sellerId"::text = ANY($1::text[]))`,
        [userIds],
      );
      const delConvs = await client.query(
        `DELETE FROM conversations WHERE "buyerId"::text = ANY($1::text[]) OR "sellerId"::text = ANY($1::text[])`,
        [userIds],
      );
      const delFavs = await client.query(
        `DELETE FROM favorites WHERE "userId"::text = ANY($1::text[])`,
        [userIds],
      );
      const delProds = await client.query(
        `DELETE FROM products WHERE "userId"::text = ANY($1::text[])`,
        [userIds],
      );
      const delUsers = await client.query(
        `DELETE FROM users WHERE id::text = ANY($1::text[])`,
        [userIds],
      );
      console.log(
        `- DB cleanup OK: reports=${delReports.rowCount}, messages=${delMsgs.rowCount}, conversations=${delConvs.rowCount}, favorites=${delFavs.rowCount}, products=${delProds.rowCount}, users=${delUsers.rowCount}`,
      );
    } catch (err) {
      console.error(`- DB cleanup warning: ${err.message}`);
    } finally {
      await client.end().catch(() => {});
    }
  }
}

async function main() {
  let exitCode = 0;
  try {
    await setupAccounts();
    await runGroup1();
    await runGroup2();
    const { product, category, campus } = await createMainTestProduct();
    await runGroup3(product);
    await runGroup4(product);
    await runGroup5(product);
    await runGroup6(product);
    const ownerSocket = await runGroup7(product);
    await runGroup8(product, ownerSocket);
    await runGroup9(category, campus);
  } catch (err) {
    console.error(`\n[FATAL] ${err.stack || err.message}`);
    exitCode = 1;
  } finally {
    await cleanup();
  }

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  console.log(`\n=== TỔNG KẾT: ${passed}/${results.length} PASS, ${failed} FAIL ===`);
  if (failed > 0) exitCode = 1;
  process.exit(exitCode);
}

main();
