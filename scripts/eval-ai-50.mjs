#!/usr/bin/env node
/**
 * Bộ 50 kịch bản đánh giá thực nghiệm 03 tính năng AI (PI 4.2 - Chặng H)
 * Dự án: Sàn mua bán đồ cũ sinh viên Đại học Thái Nguyên (TNU Market)
 *
 * Cơ cấu 50 test case:
 *   - 15 kịch bản Vision: Nhận diện danh mục & tình trạng từ ảnh (POST /api/ai/analyze-product)
 *   - 15 kịch bản Hybrid Pricing: Định giá & so sánh khoảng giá với giá thực tế (POST /api/ai/analyze-product)
 *   - 20 kịch bản Chatbot AI: Truy xuất sản phẩm thật từ câu hỏi tiếng Việt (POST /api/ai/chat)
 *
 * Cách dùng:
 *   node scripts/eval-ai-50.mjs
 *   API_BASE_URL=http://localhost:3000 node scripts/eval-ai-50.mjs --delay-ms=6500
 *   node scripts/eval-ai-50.mjs --only=vision --delay-ms=7000
 *   node scripts/eval-ai-50.mjs --dry-run
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = {
    apiUrl: (process.env.API_BASE_URL || 'http://localhost:3000').replace(/\/+$/, ''),
    delayMs: 6500, // AiRateLimitGuard giới hạn 10 lượt/phút (~6000ms/lượt)
    token: process.env.EVAL_AUTH_TOKEN || '',
    only: null, // 'vision' | 'pricing' | 'chat' | null
    out: path.join(ROOT_DIR, 'docs', 'ai-evaluation-report.md'),
    dryRun: false,
  };

  for (const arg of argv) {
    if (arg.startsWith('--api-url=')) {
      args.apiUrl = arg.slice('--api-url='.length).trim().replace(/\/+$/, '');
    } else if (arg.startsWith('--delay-ms=')) {
      const val = Number(arg.slice('--delay-ms='.length));
      if (Number.isFinite(val) && val >= 0) args.delayMs = Math.floor(val);
    } else if (arg.startsWith('--token=')) {
      args.token = arg.slice('--token='.length).trim();
    } else if (arg.startsWith('--only=')) {
      args.only = arg.slice('--only='.length).trim().toLowerCase();
    } else if (arg.startsWith('--out=')) {
      const target = arg.slice('--out='.length).trim();
      args.out = path.isAbsolute(target) ? target : path.resolve(ROOT_DIR, target);
    } else if (arg === '--dry-run') {
      args.dryRun = true;
    }
  }
  return args;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatVnd(value) {
  if (!Number.isFinite(Number(value))) return 'N/A';
  return `${Math.round(Number(value)).toLocaleString('vi-VN')}đ`;
}

function escapeMd(text) {
  return String(text ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .trim();
}

// ============================================================================
// 1. 15 KỊCH BẢN VISION (NHẬN DIỆN DANH MỤC / TÌNH TRẠNG TỪ ẢNH)
// ============================================================================
export const VISION_CASES = [
  { id: 'V01', label: 'Sách giáo trình mở', imageUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop', expectedCategory: 'Giáo trình/Sách', notes: 'Sách học đại học đã dùng 1 kỳ' },
  { id: 'V02', label: 'Chồng sách tham khảo', imageUrl: 'https://images.unsplash.com/photo-1532012197267-da84d127e765?w=600&auto=format&fit=crop', expectedCategory: 'Giáo trình/Sách', notes: 'Còn mới, không rách trang' },
  { id: 'V03', label: 'Kệ sách / truyện chữ', imageUrl: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=600&auto=format&fit=crop', expectedCategory: 'Giáo trình/Sách', notes: 'Pass lại giá sinh viên' },
  { id: 'V04', label: 'Quạt phòng trọ', imageUrl: 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=600&auto=format&fit=crop', expectedCategory: 'Đồ phòng trọ', notes: 'Quạt chạy êm, 3 tốc độ' },
  { id: 'V05', label: 'Tủ lạnh mini', imageUrl: 'https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?w=600&auto=format&fit=crop', expectedCategory: 'Đồ phòng trọ', notes: 'Đồ gia dụng phòng trọ sinh viên' },
  { id: 'V06', label: 'Đèn bàn học', imageUrl: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=600&auto=format&fit=crop', expectedCategory: 'Đồ phòng trọ', notes: 'Đèn học chống cận còn sáng tốt' },
  { id: 'V07', label: 'Bàn học gỗ gọn', imageUrl: 'https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?w=600&auto=format&fit=crop', expectedCategory: 'Bàn ghế', notes: 'Bàn học sinh viên chắc chắn' },
  { id: 'V08', label: 'Ghế xoay văn phòng', imageUrl: 'https://images.unsplash.com/photo-1580481077494-e3299ac2510e?w=600&auto=format&fit=crop', expectedCategory: 'Bàn ghế', notes: 'Ghế ngồi học lưng lưới' },
  { id: 'V09', label: 'Ghế gỗ đơn giản', imageUrl: 'https://images.unsplash.com/photo-1592078615290-033ee584e267?w=600&auto=format&fit=crop', expectedCategory: 'Bàn ghế', notes: 'Ít dùng, không lung lay' },
  { id: 'V10', label: 'Xe đạp địa hình', imageUrl: 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=600&auto=format&fit=crop', expectedCategory: 'Xe đạp', notes: 'Xe đi học quanh khu ký túc xá' },
  { id: 'V11', label: 'Xe đạp thể thao đen', imageUrl: 'https://images.unsplash.com/photo-1532298229144-0ec0c57515c0?w=600&auto=format&fit=crop', expectedCategory: 'Xe đạp', notes: 'Sang số mượt, lốp còn tốt' },
  { id: 'V12', label: 'Tai nghe chụp tai', imageUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop', expectedCategory: 'Đồ điện tử', notes: 'Dùng học online, âm thanh rõ' },
  { id: 'V13', label: 'Laptop học tập', imageUrl: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=600&auto=format&fit=crop', expectedCategory: 'Đồ điện tử', notes: 'Máy chạy mượt, kèm sạc' },
  { id: 'V14', label: 'Bàn phím cơ máy tính', imageUrl: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600&auto=format&fit=crop', expectedCategory: 'Đồ điện tử', notes: 'Gõ êm, không liệt phím' },
  { id: 'V15', label: 'Balo laptop đi học', imageUrl: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&auto=format&fit=crop', expectedCategory: 'Thời trang', notes: 'Chống thấm nhẹ, khóa kéo mượt' },
];

// ============================================================================
// 2. 15 KỊCH BẢN HYBRID PRICING (SO SÁNH GIÁ AI VS GIÁ BÁN THỰC TẾ)
// ============================================================================
export const PRICING_CASES = [
  { id: 'P01', title: 'Giáo trình Lập trình hướng đối tượng Java & C++', category: 'Giáo trình/Sách', condition: 'Mới 90%', notes: 'Không rách trang, dùng 1 kỳ tại ICTU', actualPrice: 50000 },
  { id: 'P02', title: 'Bộ đề luyện thi TOEIC ETS 2024 LC + RC', category: 'Giáo trình/Sách', condition: 'Mới 95%', notes: 'Chưa khoanh đáp án, đã bọc bìa', actualPrice: 110000 },
  { id: 'P03', title: 'Combo Toán cao cấp C1 + Xác suất thống kê', category: 'Giáo trình/Sách', condition: 'Đã qua sử dụng (85%)', notes: 'Có ghi chú nhẹ bằng bút chì', actualPrice: 60000 },
  { id: 'P04', title: 'Nồi cơm điện mini 1.2L Sunhouse chống dính', category: 'Đồ phòng trọ', condition: 'Đã qua sử dụng (85%)', notes: 'Lòng nồi còn chống dính tốt', actualPrice: 190000 },
  { id: 'P05', title: 'Bếp từ đơn Kangaroo 2000W kèm nồi lẩu', category: 'Đồ phòng trọ', condition: 'Mới 90%', notes: 'Mặt kính không nứt vỡ', actualPrice: 420000 },
  { id: 'P06', title: 'Tủ lạnh mini Aqua 90L', category: 'Đồ phòng trọ', condition: 'Đã qua sử dụng (85%)', notes: 'Làm lạnh nhanh, dùng hơn 1 năm', actualPrice: 1650000 },
  { id: 'P07', title: 'Quạt hộp Vinawind 3 tốc độ', category: 'Đồ phòng trọ', condition: 'Đã qua sử dụng (80%)', notes: 'Chạy êm, vệ sinh sạch sẽ', actualPrice: 130000 },
  { id: 'P08', title: 'Bàn học gấp gọn chân thép có khe iPad', category: 'Bàn ghế', condition: 'Mới 95%', notes: 'Ít dùng, không trầy xước', actualPrice: 120000 },
  { id: 'P09', title: 'Ghế xoay văn phòng lưng lưới', category: 'Bàn ghế', condition: 'Mới 90%', notes: 'Piston nâng hạ mượt, bánh xe tốt', actualPrice: 300000 },
  { id: 'P10', title: 'Bàn học gỗ khung sắt chữ K 1m2 x 60cm', category: 'Bàn ghế', condition: 'Đã qua sử dụng (85%)', notes: 'Khung sắt chắc chắn', actualPrice: 330000 },
  { id: 'P11', title: 'Xe đạp địa hình Martin 108', category: 'Xe đạp', condition: 'Đã qua sử dụng (80%)', notes: 'Phanh đĩa ăn, lốp còn gai', actualPrice: 950000 },
  { id: 'P12', title: 'Xe đạp thể thao Galaxy A5 bánh 26 inch', category: 'Xe đạp', condition: 'Mới 90%', notes: 'Bộ đề Shimano 21 tốc độ', actualPrice: 1850000 },
  { id: 'P13', title: 'Máy tính cầm tay Casio fx-580VN X chính hãng', category: 'Đồ điện tử', condition: 'Mới 95%', notes: 'Còn tem Bitex, phím bấm nảy', actualPrice: 430000 },
  { id: 'P14', title: 'Chuột không dây Logitech G304 Lightspeed', category: 'Đồ điện tử', condition: 'Mới 90%', notes: 'Còn receiver zin, hoạt động tốt', actualPrice: 420000 },
  { id: 'P15', title: 'Balo laptop chống sốc 15.6 inch Mikkor', category: 'Thời trang', condition: 'Mới 90%', notes: 'Khóa kéo mượt, ít dùng', actualPrice: 260000 },
];

// ============================================================================
// 3. 20 KỊCH BẢN CHATBOT AI (TRUY XUẤT SẢN PHẨM THẬT TỪ CÂU HỎI TIẾNG VIỆT)
// ============================================================================
export const CHAT_CASES = [
  { id: 'C01', query: 'Tìm giáo trình Java hoặc C++ dưới 100k', expectedCategory: 'Giáo trình/Sách', keywords: ['java', 'c++', 'lap trinh', 'giao trinh'], maxPrice: 100000 },
  { id: 'C02', query: 'Có sách cấu trúc dữ liệu giải thuật không?', expectedCategory: 'Giáo trình/Sách', keywords: ['cau truc', 'du lieu', 'giai thuat', 'giao trinh'] },
  { id: 'C03', query: 'Tìm sách ôn thi TOEIC ETS cũ', expectedCategory: 'Giáo trình/Sách', keywords: ['toeic', 'ets', 'sach'] },
  { id: 'C04', query: 'Có giáo trình kinh tế vi mô không?', expectedCategory: 'Giáo trình/Sách', keywords: ['kinh te', 'vi mo', 'giao trinh'] },
  { id: 'C05', query: 'Tìm nồi cơm điện mini dưới 300k', expectedCategory: 'Đồ phòng trọ', keywords: ['noi com'], maxPrice: 300000 },
  { id: 'C06', query: 'Có quạt cũ giá rẻ dưới 250k không?', expectedCategory: 'Đồ phòng trọ', keywords: ['quat'], maxPrice: 250000 },
  { id: 'C07', query: 'Tìm bếp từ đơn nấu ăn phòng trọ', expectedCategory: 'Đồ phòng trọ', keywords: ['bep tu', 'bep'] },
  { id: 'C08', query: 'Có tủ lạnh mini dưới 2 triệu không?', expectedCategory: 'Đồ phòng trọ', keywords: ['tu lanh'], maxPrice: 2000000 },
  { id: 'C09', query: 'Tìm đèn học chống cận kẹp bàn', expectedCategory: 'Đồ phòng trọ', keywords: ['den hoc', 'den'] },
  { id: 'C10', query: 'Tìm bàn học gấp gọn dưới 200k', expectedCategory: 'Bàn ghế', keywords: ['ban hoc', 'ban'], maxPrice: 200000 },
  { id: 'C11', query: 'Có ghế xoay văn phòng cũ không?', expectedCategory: 'Bàn ghế', keywords: ['ghe xoay', 'ghe'] },
  { id: 'C12', query: 'Tìm kệ sách gỗ cho phòng trọ', expectedCategory: 'Bàn ghế', keywords: ['ke sach', 'ke'] },
  { id: 'C13', query: 'Tìm xe đạp đi học dưới 1.5 triệu', expectedCategory: 'Xe đạp', keywords: ['xe dap'], maxPrice: 1500000 },
  { id: 'C14', query: 'Có xe đạp thể thao hoặc địa hình không?', expectedCategory: 'Xe đạp', keywords: ['xe dap', 'the thao', 'dia hinh'] },
  { id: 'C15', query: 'Tìm máy tính Casio fx-580VN X cũ', expectedCategory: 'Đồ điện tử', keywords: ['casio', 'may tinh'] },
  { id: 'C16', query: 'Có tai nghe chụp tai dưới 500k không?', expectedCategory: 'Đồ điện tử', keywords: ['tai nghe'], maxPrice: 500000 },
  { id: 'C17', query: 'Tìm chuột không dây Logitech cũ', expectedCategory: 'Đồ điện tử', keywords: ['chuot', 'logitech'] },
  { id: 'C18', query: 'Có bàn phím cơ cũ giá sinh viên không?', expectedCategory: 'Đồ điện tử', keywords: ['ban phim'] },
  { id: 'C19', query: 'Tìm balo laptop chống sốc 15.6 inch', expectedCategory: 'Thời trang', keywords: ['balo'] },
  { id: 'C20', query: 'Có áo khoác gió mùa đông dưới 400k không?', expectedCategory: 'Thời trang', keywords: ['ao khoac'], maxPrice: 400000 },
];

async function fetchWithRateLimitRetry(url, options, label) {
  const start = Date.now();
  let res = await fetch(url, options);
  if (res.status === 429) {
    const retryAfterSec = Number(res.headers.get('retry-after')) || 62;
    console.warn(`   ⏳ [${label}] Chạm rate limit 429, đợi ${retryAfterSec}s rồi thử lại...`);
    await sleep(retryAfterSec * 1000);
    res = await fetch(url, options);
  }
  const latencyMs = Date.now() - start;
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { ok: res.ok, status: res.status, json, text, latencyMs };
}

function buildAuthHeaders(token, extra = {}) {
  const headers = { ...extra };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

async function runVisionSuite(args) {
  console.log(`\n🔎 Bắt đầu đánh giá Vision (${VISION_CASES.length} kịch bản)...`);
  const results = [];
  for (let i = 0; i < VISION_CASES.length; i++) {
    const tc = VISION_CASES[i];
    if (i > 0 && args.delayMs > 0) await sleep(args.delayMs);

    try {
      const imgRes = await fetch(tc.imageUrl);
      if (!imgRes.ok) {
        results.push({ ...tc, status: 'IMG_ERR', error: `HTTP ${imgRes.status} khi tải ảnh`, latencyMs: 0, passed: false });
        console.log(`   [${tc.id}] ❌ Không tải được ảnh (${imgRes.status})`);
        continue;
      }
      const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
      const mimeType = ['image/jpeg', 'image/png', 'image/webp'].find((m) => contentType.includes(m)) || 'image/jpeg';
      const buf = Buffer.from(await imgRes.arrayBuffer());
      const formData = new FormData();
      formData.append('image', new Blob([buf], { type: mimeType }), `${tc.id}.jpg`);
      if (tc.notes) formData.append('notes', tc.notes);

      const res = await fetchWithRateLimitRetry(
        `${args.apiUrl}/api/ai/analyze-product`,
        { method: 'POST', headers: buildAuthHeaders(args.token), body: formData },
        tc.id,
      );

      if (!res.ok) {
        const msg = res.json?.message || `HTTP ${res.status}`;
        results.push({ ...tc, status: `HTTP_${res.status}`, error: msg, latencyMs: res.latencyMs, passed: false });
        console.log(`   [${tc.id}] ❌ Lỗi API: ${msg}`);
        continue;
      }

      const predictedCategory = String(res.json?.category || '').trim();
      const predictedCondition = String(res.json?.condition || '').trim();
      const catMatch = normalizeText(predictedCategory) === normalizeText(tc.expectedCategory);
      const hasCondition = predictedCondition.length >= 2;
      results.push({
        ...tc,
        status: catMatch ? 'PASS' : 'FAIL',
        predictedCategory,
        predictedCondition,
        catMatch,
        hasCondition,
        latencyMs: res.latencyMs,
        passed: catMatch,
      });
      console.log(`   [${tc.id}] ${catMatch ? '✅' : '⚠️'} Dự đoán: "${predictedCategory}" (Kỳ vọng: "${tc.expectedCategory}") - ${res.latencyMs}ms`);
    } catch (err) {
      results.push({ ...tc, status: 'ERROR', error: err.message, latencyMs: 0, passed: false });
      console.log(`   [${tc.id}] ❌ Ngoại lệ: ${err.message}`);
    }
  }
  return results;
}

async function runPricingSuite(args) {
  console.log(`\n💰 Bắt đầu đánh giá Hybrid Pricing (${PRICING_CASES.length} kịch bản)...`);
  const results = [];
  for (let i = 0; i < PRICING_CASES.length; i++) {
    const tc = PRICING_CASES[i];
    if (i > 0 && args.delayMs > 0) await sleep(args.delayMs);

    try {
      const formData = new FormData();
      formData.append('title', tc.title);
      formData.append('condition', tc.condition);
      formData.append('notes', tc.notes);
      formData.append('category', tc.category);

      const res = await fetchWithRateLimitRetry(
        `${args.apiUrl}/api/ai/analyze-product`,
        { method: 'POST', headers: buildAuthHeaders(args.token), body: formData },
        tc.id,
      );

      if (!res.ok) {
        const msg = res.json?.message || `HTTP ${res.status}`;
        results.push({ ...tc, status: `HTTP_${res.status}`, error: msg, latencyMs: res.latencyMs });
        console.log(`   [${tc.id}] ❌ Lỗi API: ${msg}`);
        continue;
      }

      const suggestedMin = Number(res.json?.suggestedMin ?? res.json?.priceRange?.min) || 0;
      const suggestedMax = Number(res.json?.suggestedMax ?? res.json?.priceRange?.max) || 0;
      let suggestedPrice = Number(res.json?.suggestedPrice) || 0;
      if (!suggestedPrice && suggestedMin && suggestedMax) {
        suggestedPrice = Math.round((suggestedMin + suggestedMax) / 2);
      }
      const deviationPct =
        suggestedPrice > 0 ? (Math.abs(suggestedPrice - tc.actualPrice) / tc.actualPrice) * 100 : null;
      const inRange = suggestedMin > 0 && suggestedMax > 0 && tc.actualPrice >= suggestedMin && tc.actualPrice <= suggestedMax;

      results.push({
        ...tc,
        status: deviationPct !== null && deviationPct <= 30 ? 'PASS' : 'WARN',
        suggestedPrice,
        suggestedMin,
        suggestedMax,
        deviationPct,
        inRange,
        latencyMs: res.latencyMs,
      });
      console.log(
        `   [${tc.id}] ${inRange ? '✅' : 'ℹ️'} AI: ${formatVnd(suggestedPrice)} [${formatVnd(suggestedMin)} - ${formatVnd(suggestedMax)}] | Thực tế: ${formatVnd(tc.actualPrice)} | Lệch: ${deviationPct !== null ? deviationPct.toFixed(1) + '%' : 'N/A'}`,
      );
    } catch (err) {
      results.push({ ...tc, status: 'ERROR', error: err.message, latencyMs: 0 });
      console.log(`   [${tc.id}] ❌ Ngoại lệ: ${err.message}`);
    }
  }
  return results;
}

async function runChatSuite(args) {
  console.log(`\n🤖 Bắt đầu đánh giá Chatbot AI (${CHAT_CASES.length} kịch bản)...`);

  // Tải danh sách sản phẩm thật từ DB qua API để đối chiếu ID
  const realProductsMap = new Map();
  try {
    const prodRes = await fetch(`${args.apiUrl}/api/products`, {
      headers: buildAuthHeaders(args.token),
    });
    if (prodRes.ok) {
      const list = await prodRes.json();
      if (Array.isArray(list)) {
        for (const p of list) {
          if (p && p.id) realProductsMap.set(String(p.id), p);
        }
      }
    }
    console.log(`   📦 Đã tải ${realProductsMap.size} sản phẩm thật từ API để đối chiếu.`);
  } catch (err) {
    console.warn(`   ⚠️ Không tải được danh sách sản phẩm đối chiếu: ${err.message}`);
  }

  const results = [];
  for (let i = 0; i < CHAT_CASES.length; i++) {
    const tc = CHAT_CASES[i];
    if (i > 0 && args.delayMs > 0) await sleep(args.delayMs);

    try {
      const res = await fetchWithRateLimitRetry(
        `${args.apiUrl}/api/ai/chat`,
        {
          method: 'POST',
          headers: buildAuthHeaders(args.token, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            message: tc.query,
            sessionId: `eval-50-${tc.id}-${Date.now()}`,
          }),
        },
        tc.id,
      );

      if (!res.ok) {
        const msg = res.status === 404
          ? 'Endpoint POST /api/ai/chat chưa được kích hoạt (404)'
          : res.json?.message || `HTTP ${res.status}`;
        results.push({ ...tc, status: res.status === 404 ? 'NOT_IMPLEMENTED' : `HTTP_${res.status}`, error: msg, latencyMs: res.latencyMs, passed: false });
        console.log(`   [${tc.id}] ❌ ${msg}`);
        continue;
      }

      const rawProducts =
        res.json?.products ??
        res.json?.recommendedProducts ??
        res.json?.metadata?.products ??
        res.json?.metadata?.recommendedProducts ??
        [];
      const returned = Array.isArray(rawProducts) ? rawProducts : [];
      const realMatched = returned.filter((item) => {
        const id = String(item?.id || '');
        const dbItem = realProductsMap.size > 0 ? realProductsMap.get(id) : item;
        if (!dbItem) return false;
        const catOk = normalizeText(dbItem.category) === normalizeText(tc.expectedCategory);
        const titleNorm = normalizeText(dbItem.title);
        const kwOk = tc.keywords.some((kw) => titleNorm.includes(normalizeText(kw)));
        const priceOk = tc.maxPrice ? Number(dbItem.price) <= tc.maxPrice * 1.15 : true;
        return (catOk || kwOk) && priceOk;
      });

      const realCount = returned.filter((item) => realProductsMap.size === 0 || realProductsMap.has(String(item?.id || ''))).length;
      const passed = realMatched.length > 0;
      results.push({
        ...tc,
        status: passed ? 'PASS' : 'FAIL',
        returnedCount: returned.length,
        realCount,
        matchedCount: realMatched.length,
        provider: res.json?.provider || res.json?.metadata?.provider || 'unknown',
        latencyMs: res.latencyMs,
        passed,
      });
      console.log(
        `   [${tc.id}] ${passed ? '✅' : '⚠️'} Trả về: ${returned.length} | ID thật: ${realCount} | Khớp tiêu chí: ${realMatched.length} (${res.latencyMs}ms)`,
      );
    } catch (err) {
      results.push({ ...tc, status: 'ERROR', error: err.message, latencyMs: 0, passed: false });
      console.log(`   [${tc.id}] ❌ Ngoại lệ: ${err.message}`);
    }
  }
  return results;
}

function buildMarkdownReport(args, visionResults, pricingResults, chatResults) {
  const nowIso = new Date().toISOString();

  // Tổng hợp Vision
  const vValid = visionResults.filter((r) => r.status === 'PASS' || r.status === 'FAIL');
  const vPass = visionResults.filter((r) => r.passed).length;
  const vCondOk = visionResults.filter((r) => r.hasCondition).length;
  const vAcc = vValid.length > 0 ? ((vPass / vValid.length) * 100).toFixed(1) : 'N/A';

  // Tổng hợp Pricing
  const pValid = pricingResults.filter((r) => typeof r.deviationPct === 'number');
  const pAvgDev =
    pValid.length > 0
      ? (pValid.reduce((sum, r) => sum + r.deviationPct, 0) / pValid.length).toFixed(1)
      : 'N/A';
  const pInRange = pValid.filter((r) => r.inRange).length;
  const pInRangePct = pValid.length > 0 ? ((pInRange / pValid.length) * 100).toFixed(1) : 'N/A';

  // Tổng hợp Chatbot
  const cValid = chatResults.filter((r) => r.status === 'PASS' || r.status === 'FAIL');
  const cPass = chatResults.filter((r) => r.passed).length;
  const cAcc = cValid.length > 0 ? ((cPass / cValid.length) * 100).toFixed(1) : 'N/A';
  const cNotImpl = chatResults.filter((r) => r.status === 'NOT_IMPLEMENTED').length;

  const lines = [
    '# Báo cáo đánh giá thực nghiệm 03 tính năng AI (50 kịch bản - PI 4.2)',
    '',
    `- **Thời gian chạy:** \`${nowIso}\``,
    `- **API Base URL:** \`${args.apiUrl}\``,
    `- **Giãn cách gọi (\`--delay-ms\`):** \`${args.delayMs} ms\``,
    `- **Tổng số kịch bản định nghĩa:** ${VISION_CASES.length + PRICING_CASES.length + CHAT_CASES.length} (${VISION_CASES.length} Vision + ${PRICING_CASES.length} Pricing + ${CHAT_CASES.length} Chatbot)`,
    '',
    '## 1. Bảng tổng hợp chỉ số định lượng',
    '',
    '| Nhóm tính năng AI | Số case chạy | Hợp lệ (HTTP 2xx) | Chỉ số chính | Kết quả |',
    '| :--- | :---: | :---: | :--- | :---: |',
    `| Vision (Nhận diện ảnh) | ${visionResults.length} | ${vValid.length} | Tỷ lệ nhận diện đúng danh mục (tình trạng có giá trị: ${vCondOk}/${vValid.length}) | **${vAcc}%** (${vPass}/${vValid.length}) |`,
    `| Hybrid Pricing (Định giá) | ${pricingResults.length} | ${pValid.length} | Độ lệch trung bình giá AI vs thực tế (MAPE) / Tỷ lệ nằm trong khoảng \`[min, max]\` | **${pAvgDev}%** / **${pInRangePct}%** |`,
    `| Chatbot AI (Truy xuất sản phẩm) | ${chatResults.length} | ${cValid.length} | Tỷ lệ truy xuất đúng sản phẩm thật khớp tiêu chí | **${cAcc}%** (${cPass}/${cValid.length}) |`,
    '',
  ];

  if (cNotImpl > 0) {
    lines.push(
      `> **Lưu ý:** Có ${cNotImpl} kịch bản Chatbot trả về \`HTTP 404\` vì endpoint \`POST /api/ai/chat\` chưa được đăng ký trên Backend đang chạy.`,
      '',
    );
  }

  lines.push(
    '## 2. Chi tiết 15 kịch bản Vision (`POST /api/ai/analyze-product`)',
    '',
    '| ID | Mô tả ảnh | Danh mục kỳ vọng | Danh mục AI dự đoán | Tình trạng AI | Thời gian (ms) | Kết quả |',
    '| :---: | :--- | :--- | :--- | :--- | :---: | :---: |',
  );
  for (const r of visionResults) {
    lines.push(
      `| ${r.id} | ${escapeMd(r.label)} | ${escapeMd(r.expectedCategory)} | ${escapeMd(r.predictedCategory || r.error || '-')} | ${escapeMd(r.predictedCondition || '-')} | ${r.latencyMs ?? 0} | ${r.status} |`,
    );
  }

  lines.push(
    '',
    '## 3. Chi tiết 15 kịch bản Hybrid Pricing (`POST /api/ai/analyze-product`)',
    '',
    '| ID | Sản phẩm | Tình trạng | Giá thực tế | AI đề xuất | Khoảng `[min - max]` | Độ lệch (%) | Trong khoảng | Kết quả |',
    '| :---: | :--- | :--- | ---: | ---: | :---: | :---: | :---: | :---: |',
  );
  for (const r of pricingResults) {
    const devStr = typeof r.deviationPct === 'number' ? `${r.deviationPct.toFixed(1)}%` : escapeMd(r.error || 'N/A');
    const rangeStr = r.suggestedMin && r.suggestedMax ? `${formatVnd(r.suggestedMin)} - ${formatVnd(r.suggestedMax)}` : '-';
    lines.push(
      `| ${r.id} | ${escapeMd(r.title)} | ${escapeMd(r.condition)} | ${formatVnd(r.actualPrice)} | ${r.suggestedPrice ? formatVnd(r.suggestedPrice) : '-'} | ${rangeStr} | ${devStr} | ${r.inRange ? 'Có' : 'Không'} | ${r.status} |`,
    );
  }

  lines.push(
    '',
    '## 4. Chi tiết 20 kịch bản Chatbot AI (`POST /api/ai/chat`)',
    '',
    '| ID | Câu hỏi tự nhiên tiếng Việt | Danh mục kỳ vọng | Trả về | ID thật | Khớp tiêu chí | Provider | Thời gian (ms) | Kết quả |',
    '| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |',
  );
  for (const r of chatResults) {
    lines.push(
      `| ${r.id} | ${escapeMd(r.query)} | ${escapeMd(r.expectedCategory)} | ${r.returnedCount ?? '-'} | ${r.realCount ?? '-'} | ${r.matchedCount ?? '-'} | ${escapeMd(r.provider || '-')} | ${r.latencyMs ?? 0} | ${r.status}${r.error ? ` (${escapeMd(r.error)})` : ''} |`,
    );
  }

  lines.push('');
  return lines.join('\n');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const totalCases = VISION_CASES.length + PRICING_CASES.length + CHAT_CASES.length;

  console.log('================================================================');
  console.log('  ĐÁNH GIÁ THỰC NGHIỆM 03 TÍNH NĂNG AI - TNU MARKET (PI 4.2)');
  console.log('================================================================');
  console.log(`• API Base URL : ${args.apiUrl}`);
  console.log(`• Delay        : ${args.delayMs} ms`);
  console.log(`• Filter       : ${args.only || 'Tất cả (50 kịch bản)'}`);
  console.log(`• File báo cáo : ${args.out}`);
  console.log(`• Cơ cấu       : ${VISION_CASES.length} Vision + ${PRICING_CASES.length} Pricing + ${CHAT_CASES.length} Chatbot = ${totalCases}`);

  if (args.dryRun) {
    console.log('\n✅ Chế độ --dry-run: cấu trúc 50 kịch bản hợp lệ, không gửi request tới API.');
    return;
  }

  // Kiểm tra nhanh health của API
  try {
    const healthRes = await fetch(`${args.apiUrl}/api/health`);
    if (!healthRes.ok) {
      console.warn(`⚠️ /api/health trả về HTTP ${healthRes.status}.`);
    } else {
      console.log('✅ Backend /api/health phản hồi OK.');
    }
  } catch (err) {
    console.error(`❌ Không thể kết nối tới ${args.apiUrl}/api/health: ${err.message}`);
    console.error('   Vui lòng khởi chạy backend trước khi chạy script đánh giá.');
    process.exit(1);
  }

  const visionResults = !args.only || args.only === 'vision' ? await runVisionSuite(args) : [];
  if (visionResults.length > 0 && (!args.only || args.only === 'pricing' || args.only === 'chat') && args.delayMs > 0) {
    await sleep(args.delayMs);
  }
  const pricingResults = !args.only || args.only === 'pricing' ? await runPricingSuite(args) : [];
  if (pricingResults.length > 0 && (!args.only || args.only === 'chat') && args.delayMs > 0) {
    await sleep(args.delayMs);
  }
  const chatResults = !args.only || args.only === 'chat' ? await runChatSuite(args) : [];

  const report = buildMarkdownReport(args, visionResults, pricingResults, chatResults);
  fs.mkdirSync(path.dirname(args.out), { recursive: true });
  fs.writeFileSync(args.out, report, 'utf8');

  console.log(`\n📄 Đã xuất báo cáo đánh giá thực nghiệm tại: ${args.out}`);
}

main();
