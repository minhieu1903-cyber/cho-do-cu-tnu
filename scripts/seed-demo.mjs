#!/usr/bin/env node
/**
 * Script nạp dữ liệu thử nghiệm định lượng (PI 4.1 - Chặng H)
 * Dự án: Sàn mua bán đồ cũ sinh viên Đại học Thái Nguyên (TNU Market)
 *
 * Cách dùng:
 *   node scripts/seed-demo.mjs          # Nạp bổ sung an toàn (idempotent, không xóa dữ liệu thật)
 *   node scripts/seed-demo.mjs --reset  # Xóa riêng dữ liệu demo (@demo.tnu.edu.vn) rồi nạp lại
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');

// Nạp pg và bcryptjs trực tiếp từ backend/node_modules
const requireFromBackend = createRequire(path.join(BACKEND_DIR, 'package.json'));
const { Client } = requireFromBackend('pg');
const bcrypt = requireFromBackend('bcryptjs');

const DEMO_EMAIL_DOMAIN = 'demo.tnu.edu.vn';
const DEMO_PASSWORD_PLAIN = 'Demo@1234';
const TOTAL_USERS = 50;
const TOTAL_PRODUCTS = 250;

/**
 * Đọc biến môi trường từ backend/.env mà không chỉnh sửa hay in ra giá trị bí mật.
 */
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

/**
 * Sinh UUID tất định (v5-like) từ khóa chuỗi để chạy lại nhiều lần không trùng lặp.
 */
function deterministicUuid(seedKey) {
  const hash = crypto.createHash('sha256').update(`tnu-market-demo:${seedKey}`).digest();
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/**
 * Bộ sinh số giả ngẫu nhiên tất định (Mulberry32) giúp số liệu nhất quán giữa các lần chạy.
 */
function createRng(seed = 20261217) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

function randInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function roundToStep(value, step = 5000) {
  return Math.max(step, Math.round(value / step) * step);
}

function daysAgo(days, hoursOffset = 0) {
  return new Date(Date.now() - (days * 24 + hoursOffset) * 3600 * 1000);
}

const CATEGORIES = [
  { name: 'Giáo trình/Sách', slug: 'giao-trinh-sach', icon: 'BookOpen', count: 42 },
  { name: 'Đồ phòng trọ', slug: 'do-phong-tro', icon: 'Home', count: 42 },
  { name: 'Bàn ghế', slug: 'ban-ghe', icon: 'Armchair', count: 42 },
  { name: 'Xe đạp', slug: 'xe-dap', icon: 'Bike', count: 42 },
  { name: 'Đồ điện tử', slug: 'do-dien-tu', icon: 'Laptop', count: 41 },
  { name: 'Thời trang', slug: 'thoi-trang', icon: 'Shirt', count: 41 },
];

const UNIVERSITIES = [
  {
    code: 'ICTU',
    name: 'ĐH CNTT&TT - ICTU',
    address: 'Đường Z115, Xã Quyết Thắng, TP. Thái Nguyên',
    preferredAreas: ['Z115', 'Quyết Thắng', 'Tân Thịnh'],
  },
  {
    code: 'TUEBA',
    name: 'ĐH Kinh tế & QTKD - TUEBA',
    address: 'Phường Tân Thịnh, TP. Thái Nguyên',
    preferredAreas: ['Tân Thịnh', 'Quang Trung', 'Quyết Thắng'],
  },
  {
    code: 'TNUE',
    name: 'ĐH Sư phạm - TNUE',
    address: 'Số 20 Lương Ngọc Quyến, Phường Quang Trung, TP. Thái Nguyên',
    preferredAreas: ['Quang Trung', 'Tân Thịnh', 'Thịnh Đán'],
  },
  {
    code: 'TNUS',
    name: 'ĐH Khoa học - TNUS',
    address: 'Phường Tân Thịnh, TP. Thái Nguyên',
    preferredAreas: ['Tân Thịnh', 'Z115', 'Quyết Thắng'],
  },
  {
    code: 'TUMP',
    name: 'ĐH Y Dược - TUMP',
    address: 'Số 284 Lương Ngọc Quyến, Phường Quang Trung, TP. Thái Nguyên',
    preferredAreas: ['Quang Trung', 'Thịnh Đán', 'Tân Thịnh'],
  },
  {
    code: 'TUAF',
    name: 'ĐH Nông Lâm - TUAF',
    address: 'Tổ 10, Xã Quyết Thắng, TP. Thái Nguyên',
    preferredAreas: ['Quyết Thắng', 'Z115', 'Thịnh Đán'],
  },
  {
    code: 'TNUT',
    name: 'ĐH Kỹ thuật Công nghiệp - TNUT',
    address: 'Số 666 Đường 3/2, Phường Tích Lương, TP. Thái Nguyên',
    preferredAreas: ['Thịnh Đán', 'Quang Trung', 'Tân Thịnh'],
  },
];

const AREAS = [
  { name: 'Quyết Thắng', address: 'Khu vực trọ sinh viên Xã Quyết Thắng, TP. Thái Nguyên' },
  { name: 'Tân Thịnh', address: 'Khu vực trọ sinh viên Phường Tân Thịnh, TP. Thái Nguyên' },
  { name: 'Quang Trung', address: 'Khu vực trọ sinh viên Phường Quang Trung, TP. Thái Nguyên' },
  { name: 'Z115', address: 'Khu vực đường Z115, gần ĐH CNTT&TT - ICTU, TP. Thái Nguyên' },
  { name: 'Thịnh Đán', address: 'Khu vực trọ sinh viên Phường Thịnh Đán, TP. Thái Nguyên' },
];

const AREA_STREETS = {
  'Quyết Thắng': ['Tổ 8, Xã Quyết Thắng', 'Tổ 10, Xã Quyết Thắng', 'Khu đô thị ĐHTN, Quyết Thắng', 'Ngõ 12 Quyết Thắng'],
  'Tân Thịnh': ['Ngõ 33 Hoàng Văn Thụ, Tân Thịnh', 'Tổ 5, Phường Tân Thịnh', 'Đường Phủ Thượng Hồng, Tân Thịnh', 'Gần cổng TUEBA, Tân Thịnh'],
  'Quang Trung': ['Đường Lương Ngọc Quyến, Quang Trung', 'Ngõ 184 Lương Ngọc Quyến, Quang Trung', 'Tổ 3, Phường Quang Trung', 'Gần cổng phụ TNUE, Quang Trung'],
  'Z115': ['Đường Z115, Quyết Thắng', 'Ngõ 22 đường Z115', 'Khu trọ sinh viên Z115, gần ICTU', 'Mặt đường Z115, Tân Thịnh'],
  'Thịnh Đán': ['Đường Quang Trung kéo dài, Thịnh Đán', 'Tổ 7, Phường Thịnh Đán', 'Khu trọ gần ĐH Y Dược, Thịnh Đán', 'Ngõ 45 Thịnh Đán'],
};

const LAST_NAMES = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Vũ', 'Phan', 'Đặng', 'Bùi', 'Đỗ', 'Nông', 'Dương', 'Lương', 'Ma', 'Triệu'];
const MIDDLE_NAMES_M = ['Văn', 'Minh', 'Quốc', 'Hoàng', 'Đức', 'Anh', 'Hữu', 'Tiến', 'Quang', 'Tuấn', 'Xuân'];
const MIDDLE_NAMES_F = ['Thị', 'Thu', 'Ngọc', 'Phương', 'Thanh', 'Khánh', 'Hồng', 'Minh', 'Thảo', 'Lan'];
const FIRST_NAMES_M = ['Nam', 'Hùng', 'Long', 'Quân', 'Việt', 'Tuấn', 'Đức', 'Hải', 'Dũng', 'Kiên', 'Trung', 'Sơn', 'Phong', 'Đạt', 'Khoa', 'Huy', 'Bách', 'Thịnh', 'Cường', 'Tùng'];
const FIRST_NAMES_F = ['Mai', 'Trang', 'Hoa', 'Quỳnh', 'Linh', 'Anh', 'Hương', 'Thảo', 'Ngân', 'Nhi', 'Yến', 'Vân', 'My', 'Vy', 'Huyền', 'Ngọc', 'Châu', 'Hà', 'Diệp', 'Trâm'];

const CONDITIONS = [
  { label: 'Likenew 98%', ratioMin: 0.80, ratioMax: 0.88, note: 'Khấu hao nhẹ ~15% so với giá mới do giữ gìn kỹ.' },
  { label: 'Mới 95%', ratioMin: 0.72, ratioMax: 0.80, note: 'Khấu hao ~25% so với giá mới, ngoại hình còn rất đẹp.' },
  { label: 'Mới 90%', ratioMin: 0.68, ratioMax: 0.76, note: 'Khấu hao ~28% so với giá mới, sử dụng ổn định.' },
  { label: 'Đã qua sử dụng (85%)', ratioMin: 0.58, ratioMax: 0.68, note: 'Khấu hao ~37% so với giá mới, có dấu vết dùng nhẹ.' },
  { label: 'Đã qua sử dụng (80%)', ratioMin: 0.52, ratioMax: 0.62, note: 'Khấu hao ~43% so với giá mới, hoạt động bình thường.' },
  { label: 'Cũ / trầy xước nhẹ (70%)', ratioMin: 0.42, ratioMax: 0.52, note: 'Khấu hao ~53% so với giá mới do có vết xước ngoài.' },
];

// Ảnh Unsplash thật, ổn định (tái sử dụng các ID từ products.seed.ts và bổ sung đúng từng nhóm đồ)
const IMAGES_BY_GROUP = {
  books: [
    'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1532012197267-da84d127e765?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=600&auto=format&fit=crop',
  ],
  dorm: [
    'https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=600&auto=format&fit=crop',
  ],
  furniture: [
    'https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1580481077494-e3299ac2510e?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1505843490538-5133c6c7d0e1?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1592078615290-033ee584e267?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=600&auto=format&fit=crop',
  ],
  bikes: [
    'https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1532298229144-0ec0c57515c0?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1507035895480-2b3156c31fc8?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1571068316344-75bc76f77890?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1576435728678-68d0fbf94e91?w=600&auto=format&fit=crop',
  ],
  electronics: [
    'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1594980598770-a771c229712a?w=600&auto=format&fit=crop',
  ],
  fashion: [
    'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=600&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=600&auto=format&fit=crop',
  ],
};

const PRODUCT_CATALOG = {
  'Giáo trình/Sách': [
    { name: 'Giáo trình Cấu trúc dữ liệu & Giải thuật', newPrice: 95000, img: IMAGES_BY_GROUP.books[0], desc: 'Sách bản in rõ nét, không rách trang, có gạch ý trọng tâm bằng bút chì rất tiện ôn thi cuối kỳ.' },
    { name: 'Giáo trình Lập trình hướng đối tượng Java & C++', newPrice: 85000, img: IMAGES_BY_GROUP.books[1], desc: 'Dùng chuẩn cho sinh viên CNTT năm 2, giữ gìn cẩn thận, kèm vài tờ đề cương photo.' },
    { name: 'Combo Toán cao cấp C1 + Xác suất thống kê', newPrice: 110000, img: IMAGES_BY_GROUP.books[2], desc: 'Trọn bộ 2 cuốn đại cương, giấy trắng sạch, học xong qua môn nên pass lại giá mềm.' },
    { name: 'Giáo trình Kinh tế vi mô & vĩ mô', newPrice: 120000, img: IMAGES_BY_GROUP.books[3], desc: 'Sách chuẩn khối ngành Kinh tế - QTKD, có note công thức quan trọng gọn gàng.' },
    { name: 'Sách Giải phẫu người Tập 1 & 2', newPrice: 280000, img: IMAGES_BY_GROUP.books[4], desc: 'Hình minh họa màu sắc nét, cực kỳ hữu ích cho sinh viên Y Dược năm nhất, năm hai.' },
    { name: 'Bộ đề luyện thi TOEIC ETS 2024 LC + RC', newPrice: 160000, img: IMAGES_BY_GROUP.books[5], desc: 'Đã bọc bìa nilon, mình làm ra giấy nháp nên trong sách còn sạch tinh chưa khoanh đáp án.' },
    { name: 'Giáo trình Triết học Mác - Lênin & Pháp luật đại cương', newPrice: 75000, img: IMAGES_BY_GROUP.books[0], desc: 'Bản xuất bản mới nhất, không bị quăn góc, pass nhanh cho các bạn khóa dưới.' },
    { name: 'Giáo trình Cơ sở dữ liệu & SQL Server', newPrice: 90000, img: IMAGES_BY_GROUP.books[1], desc: 'Có ví dụ bài tập thực hành rõ ràng, phù hợp làm đồ án cơ sở ngành.' },
    { name: 'Sách Nguyên lý Kế toán & Bài tập', newPrice: 105000, img: IMAGES_BY_GROUP.books[3], desc: 'Kèm cuốn sách bài tập có hướng dẫn định khoản chi tiết.' },
    { name: 'Giáo trình Tâm lý học đại cương & Giáo dục học', newPrice: 80000, img: IMAGES_BY_GROUP.books[2], desc: 'Dùng cho sinh viên Sư phạm, sách còn mới, bảo quản khô ráo.' },
  ],
  'Đồ phòng trọ': [
    { name: 'Nồi cơm điện mini 1.2L Sunhouse chống dính', newPrice: 360000, img: IMAGES_BY_GROUP.dorm[1], desc: 'Lòng nồi chống dính còn nguyên không bong tróc, nấu vừa đủ 1-2 sinh viên ăn.' },
    { name: 'Quạt hộp tản gió Vinawind chạy êm', newPrice: 260000, img: IMAGES_BY_GROUP.dorm[0], desc: '3 tốc độ gió mát sâu, không kêu ồn ban đêm, rất hợp phòng trọ nhỏ.' },
    { name: 'Bếp từ đơn Kangaroo 2000W kèm nồi lẩu', newPrice: 680000, img: IMAGES_BY_GROUP.dorm[1], desc: 'Mặt kính cường lực dễ lau chùi, đun sôi nhanh, tặng kèm nồi lẩu inox.' },
    { name: 'Tủ lạnh mini Aqua 90L tiết kiệm điện', newPrice: 2700000, img: IMAGES_BY_GROUP.dorm[2], desc: 'Làm lạnh nhanh, ngăn đá đóng tuyết ít, chạy êm ru, ra trường chuyển về quê nên pass.' },
    { name: 'Ấm siêu tốc inox 1.8L Sunhouse', newPrice: 160000, img: IMAGES_BY_GROUP.dorm[1], desc: 'Tự ngắt khi sôi, đáy sạch không đóng cặn, đun nước pha mì cực nhanh.' },
    { name: 'Đèn học chống cận Rạng Đông kẹp bàn', newPrice: 210000, img: IMAGES_BY_GROUP.dorm[4], desc: 'Ánh sáng vàng dịu mắt, cổ ngỗng xoay linh hoạt, còn bóng LED sáng tốt.' },
    { name: 'Giá phơi quần áo inox 2 tầng có bánh xe', newPrice: 240000, img: IMAGES_BY_GROUP.dorm[3], desc: 'Khung inox chắc chắn chịu lực tốt, tháo lắp gọn nhẹ chở được bằng xe máy.' },
    { name: 'Tủ vải khung thép 3 buồng đựng quần áo', newPrice: 290000, img: IMAGES_BY_GROUP.dorm[5], desc: 'Áo vải không rách, khóa kéo mượt, đựng được nhiều quần áo mùa đông Thái Nguyên.' },
    { name: 'Quạt đứng Senko lồng sắt cao 1.2m', newPrice: 380000, img: IMAGES_BY_GROUP.dorm[0], desc: 'Gió mạnh, tuốc năng quay đều, chân đế nặng đứng vững không rung lắc.' },
    { name: 'Đệm bông ép gấp 3 kích thước 1m2 x 1m9', newPrice: 750000, img: IMAGES_BY_GROUP.dorm[3], desc: 'Đệm dày 5cm nằm không bị xẹp lún, vỏ đệm đã giặt sạch thơm tho.' },
  ],
  'Bàn ghế': [
    { name: 'Bàn học gấp gọn chân thép có khe cắm iPad', newPrice: 180000, img: IMAGES_BY_GROUP.furniture[0], desc: 'Mặt gỗ MDF phủ melamine chống nước nhẹ, gấp lại cất gọn sau khi học.' },
    { name: 'Bàn học gỗ khung sắt chữ K 1m2 x 60cm', newPrice: 550000, img: IMAGES_BY_GROUP.furniture[3], desc: 'Rộng rãi đặt được cả laptop, màn hình rời và giá sách mini, khung sắt sơn tĩnh điện chắc chắn.' },
    { name: 'Ghế xoay văn phòng lưng lưới thoáng khí', newPrice: 480000, img: IMAGES_BY_GROUP.furniture[1], desc: 'Piston nâng hạ mượt, bánh xe lăn êm, ngồi học và làm đồ án lâu không mỏi lưng.' },
    { name: 'Bàn làm việc gỗ chữ Z 1m x 60cm', newPrice: 490000, img: IMAGES_BY_GROUP.furniture[0], desc: 'Thiết kế hiện đại, có lỗ đi dây gọn gàng, tháo rời 4 ốc mang về rất tiện.' },
    { name: 'Ghế Eames chân gỗ sồi nệm êm', newPrice: 260000, img: IMAGES_BY_GROUP.furniture[2], desc: 'Màu trắng/đen tối giản, chân gỗ chắc chắn không lung lay.' },
    { name: 'Kệ sách gỗ 4 tầng đứng gọn phòng trọ', newPrice: 320000, img: IMAGES_BY_GROUP.furniture[3], desc: 'Đựng được khoảng 40-50 cuốn giáo trình và đồ decor, gỗ không mối mọt.' },
    { name: 'Ghế bệt tựa lưng Tatami 5 cấp độ gập', newPrice: 240000, img: IMAGES_BY_GROUP.furniture[5], desc: 'Đệm mút dày êm, vỏ tháo giặt được, rất hợp ngồi bàn gấp học bài.' },
    { name: 'Bàn trà sofa mini chân gỗ tự nhiên', newPrice: 290000, img: IMAGES_BY_GROUP.furniture[4], desc: 'Phù hợp trang trí phòng trọ, mặt bàn láng mịn dễ vệ sinh.' },
    { name: 'Bộ bàn ăn xếp inox 1m kèm 2 ghế đẩu', newPrice: 420000, img: IMAGES_BY_GROUP.furniture[4], desc: 'Gọn nhẹ, chống gỉ tốt, tiện ăn cơm nhóm bạn cùng phòng.' },
    { name: 'Ghế công thái học Sihoo M18 (bản tiêu chuẩn)', newPrice: 2100000, img: IMAGES_BY_GROUP.furniture[1], desc: 'Có tựa đầu và đệm thắt lưng chỉnh được, dùng giữ gìn nên lưới còn căng.' },
  ],
  'Xe đạp': [
    { name: 'Xe đạp địa hình Martin 108 khung thép', newPrice: 1800000, img: IMAGES_BY_GROUP.bikes[0], desc: 'Phanh đĩa ăn, lốp còn gai dày, đi học quanh khu Z115 - Quyết Thắng cực bền.' },
    { name: 'Xe đạp thể thao Galaxy A5 bánh 26 inch', newPrice: 2900000, img: IMAGES_BY_GROUP.bikes[1], desc: 'Bộ đề Shimano 21 tốc độ sang số mượt, leo dốc khu Nông Lâm - ICTU nhẹ nhàng.' },
    { name: 'Xe đạp mini Thống Nhất New 26 cho nữ', newPrice: 1950000, img: IMAGES_BY_GROUP.bikes[2], desc: 'Có giỏ trước và gác baga sau chắc chắn, xích líp mới tra dầu.' },
    { name: 'Xe đạp touring Giant Escape 3 cũ', newPrice: 6800000, img: IMAGES_BY_GROUP.bikes[3], desc: 'Khung nhôm nhẹ, đạp lướt, phù hợp vừa đi học vừa thể dục buổi chiều.' },
    { name: 'Xe đạp Fixed Gear Tsunami SNM100 size M', newPrice: 3600000, img: IMAGES_BY_GROUP.bikes[4], desc: 'Lắp sẵn phanh trước an toàn, khung không móp méo, kiểu dáng thể thao.' },
    { name: 'Xe đạp thể thao Trinx M136 khung nhôm', newPrice: 3800000, img: IMAGES_BY_GROUP.bikes[1], desc: 'Phuộc nhún êm, vừa thay cặp săm lốp mới, mua về chỉ việc chạy.' },
    { name: 'Xe đạp gấp gọn Fornix F160 bánh 20 inch', newPrice: 2600000, img: IMAGES_BY_GROUP.bikes[0], desc: 'Gấp gọn trong 10 giây, để trong phòng trọ không tốn diện tích.' },
    { name: 'Xe đạp Asama Breeze nữ có khóa dây', newPrice: 1650000, img: IMAGES_BY_GROUP.bikes[2], desc: 'Đạp nhẹ, yên êm, tặng kèm khóa số chống trộm.' },
    { name: 'Xe đạp địa hình Fascino FS126', newPrice: 2200000, img: IMAGES_BY_GROUP.bikes[3], desc: 'Màu đen nhám nam tính, phanh cơ trước sau ổn định.' },
    { name: 'Xe đạp đường phố Califa CT200', newPrice: 2500000, img: IMAGES_BY_GROUP.bikes[4], desc: 'Bánh 700c đạp nhẹ, ít tốn sức, chuyển sang đi xe máy nên thanh lý.' },
  ],
  'Đồ điện tử': [
    { name: 'Tai nghe chụp tai Gaming Havit H2002D', newPrice: 590000, img: IMAGES_BY_GROUP.electronics[0], desc: 'Âm bass chắc, mic rời lọc tạp âm tốt, học online hay họp nhóm đều rõ.' },
    { name: 'Laptop Dell Latitude 5490 i5-8350U / 8GB / SSD 256GB', newPrice: 6800000, img: IMAGES_BY_GROUP.electronics[1], desc: 'Máy chạy mượt VS Code, Office, pin còn khoảng 3 tiếng, kèm sạc zin.' },
    { name: 'Bàn phím cơ DareU EK87 Red Switch', newPrice: 480000, img: IMAGES_BY_GROUP.electronics[2], desc: 'Gõ êm không quá ồn trong ký túc xá, LED đầy đủ, không liệt phím.' },
    { name: 'Chuột không dây Logitech G304 Lightspeed', newPrice: 690000, img: IMAGES_BY_GROUP.electronics[3], desc: 'Mắt đọc Hero nhạy, tặng kèm 2 viên pin AA, còn đầu receiver zin.' },
    { name: 'Màn hình LG 24 inch IPS Full HD 75Hz', newPrice: 2450000, img: IMAGES_BY_GROUP.electronics[4], desc: 'Không điểm chết, không hở sáng, tặng kèm cáp HDMI.' },
    { name: 'Máy tính cầm tay Casio fx-580VN X chính hãng', newPrice: 650000, img: IMAGES_BY_GROUP.electronics[5], desc: 'Còn tem Bitex, phím bấm nảy, pin dùng lâu, qua môn giải tích nên pass.' },
    { name: 'Laptop Asus VivoBook 15 i5-1135G7 / 8GB / 512GB', newPrice: 9500000, img: IMAGES_BY_GROUP.electronics[1], desc: 'Màn hình mỏng đẹp, ngoại hình giữ kỹ, phù hợp làm đồ án và thuyết trình.' },
    { name: 'Chuột không dây Logitech M331 Silent', newPrice: 320000, img: IMAGES_BY_GROUP.electronics[3], desc: 'Click siêu êm, hợp mang lên thư viện hoặc ngồi phòng trọ ban đêm.' },
    { name: 'Tai nghe Bluetooth JBL Tune 510BT', newPrice: 890000, img: IMAGES_BY_GROUP.electronics[0], desc: 'Pin trâu 35-40 tiếng, kết nối ổn định, đệm tai mềm.' },
    { name: 'Bàn phím không dây Logitech K380', newPrice: 590000, img: IMAGES_BY_GROUP.electronics[2], desc: 'Nhỏ gọn bỏ vừa balo, kết nối cùng lúc 3 thiết bị laptop/iPad/điện thoại.' },
  ],
  'Thời trang': [
    { name: 'Áo khoác gió 2 lớp chống nước Uniqlo', newPrice: 490000, img: IMAGES_BY_GROUP.fashion[0], desc: 'Chắn gió tốt đi học sáng sớm mùa đông Thái Nguyên, khóa kéo mượt.' },
    { name: 'Balo laptop chống sốc 15.6 inch Mikkor', newPrice: 450000, img: IMAGES_BY_GROUP.fashion[1], desc: 'Nhiều ngăn rộng đựng laptop + 4-5 cuốn giáo trình, đệm vai êm.' },
    { name: 'Giày sneaker Nike Air Force 1 trắng (Rep 1:1)', newPrice: 550000, img: IMAGES_BY_GROUP.fashion[2], desc: 'Đã vệ sinh sạch sẽ, đế còn nguyên vân, dễ phối đồ đi học.' },
    { name: 'Áo phông cotton form rộng Coolmate', newPrice: 180000, img: IMAGES_BY_GROUP.fashion[3], desc: 'Vải mát thấm hút mồ hôi, ít nhăn, mới mặc vài lần.' },
    { name: 'Áo khoác jean nam/nữ unisex màu xanh đậm', newPrice: 420000, img: IMAGES_BY_GROUP.fashion[4], desc: 'Chất bò dày dặn, không phai màu, cúc kim loại chắc chắn.' },
    { name: 'Áo hoodie nỉ bông dày dặn mùa đông', newPrice: 320000, img: IMAGES_BY_GROUP.fashion[5], desc: 'Nỉ bông ấm, không xù lông, mặc đi học sáng rét cực thích.' },
    { name: 'Balo thời trang chống thấm đi học SimpleCarry', newPrice: 390000, img: IMAGES_BY_GROUP.fashion[1], desc: 'Chống thấm mưa phùn tốt, đường may chắc chắn.' },
    { name: 'Áo sơ mi trắng công sở mặc bảo vệ đồ án', newPrice: 240000, img: IMAGES_BY_GROUP.fashion[3], desc: 'Form đứng lịch sự, mới mặc đúng 2 lần bảo vệ và chụp kỷ yếu.' },
    { name: 'Áo phao siêu nhẹ có mũ màu đen', newPrice: 580000, img: IMAGES_BY_GROUP.fashion[0], desc: 'Siêu ấm mà nhẹ tênh, gấp gọn bỏ cốp xe được.' },
    { name: 'Giày chạy bộ Biti’s Hunter X chính hãng', newPrice: 750000, img: IMAGES_BY_GROUP.fashion[2], desc: 'Đế nhẹ êm chân, phù hợp chạy thể dục hoặc học giáo dục thể chất.' },
  ],
};

const TITLE_SUFFIXES = ['(giá sinh viên)', 'pass nhanh', 'còn tốt', 'ít dùng', 'gần cổng trường', 'giữ kỹ', 'chính chủ', 'có fix nhẹ'];

const CHAT_SCRIPTS = [
  [
    'Chào bạn, món này còn không ạ?',
    'Còn bạn nhé, mình đang để ở phòng trọ.',
    'Bạn có bớt chút xăng xe cho sinh viên không?',
    'Mình bớt nhẹ 10-20k nếu bạn qua lấy trong chiều nay nhé.',
    'Ok bạn, tầm 5h30 tan học mình qua xem trực tiếp!',
  ],
  [
    'Bạn ơi đồ còn mới khoảng bao nhiêu % thế?',
    'Còn khoảng 90% như ảnh mình chụp, dùng bình thường không lỗi gì bạn ạ.',
    'Mình ở gần khu Z115, bạn có tiện ship sang cổng trường không?',
    'Tiện đường đi học sáng mai mình mang qua cho bạn xem luôn.',
  ],
  [
    'Cho mình hỏi bạn dùng món này được bao lâu rồi?',
    'Mình mới dùng được 1 kỳ thôi, giờ chuyển phòng nên thanh lý bớt.',
    'Bạn giữ chỗ giúp mình đến tối nay được không?',
    'Được bạn nhé, mình chuyển trạng thái sang Đã giữ chỗ cho bạn.',
  ],
  [
    'Món này còn phụ kiện kèm theo không bạn?',
    'Còn đầy đủ phụ kiện như mình ghi trong mô tả đó bạn.',
    'Oke bạn gửi mình địa chỉ cụ thể với số điện thoại nhé.',
    'Mình ở gần cổng phụ trường, qua cứ gọi mình ra đón.',
  ],
];

const REVIEW_COMMENTS_POSITIVE = [
  'Bạn bán rất nhiệt tình, đồ đúng như mô tả, giá mềm cho sinh viên.',
  'Giao dịch nhanh gọn ngay cổng trường, hàng còn rất mới. 5 sao!',
  'Chủ tin thân thiện, cho kiểm tra kỹ trước khi lấy, còn fix nhẹ xăng xe.',
  'Đồ dùng ổn định, đáng tiền. Cảm ơn bạn nhiều nhé!',
  'Hẹn đúng giờ, đóng gói cẩn thận, rất uy tín trong cộng đồng TNU.',
  'Chất lượng tốt hơn mong đợi, sẽ ủng hộ nếu bạn pass thêm đồ.',
];

const REVIEW_COMMENTS_NEUTRAL = [
  'Đồ dùng ổn, có vài vết xước nhỏ hơn ảnh nhưng vẫn chấp nhận được so với giá.',
  'Giao dịch ổn, hơi trễ giờ hẹn 10 phút nhưng bạn bán có xin lỗi nhiệt tình.',
];

const REVIEW_COMMENTS_LOW = [
  'Ngoại hình cũ hơn mô tả một chút, nên chụp rõ góc hơn.',
];

const REPORT_REASONS = [
  { reason: 'Giá không đúng thực tế', details: 'Tiêu đề ghi giá thấp nhưng mô tả yêu cầu inbox giá khác.' },
  { reason: 'Ảnh không khớp sản phẩm', details: 'Nghi ngờ sử dụng ảnh mạng chưa có ảnh chụp thật.' },
  { reason: 'Tin đăng trùng lặp / spam', details: 'Thấy tin tương tự đăng nhiều lần trong cùng một ngày.' },
  { reason: 'Đã bán nhưng chưa cập nhật', details: 'Nhắn tin hỏi thì báo đã bán từ tuần trước nhưng tin vẫn để Đang bán.' },
  { reason: 'Thông tin mô tả thiếu rõ ràng', details: 'Không ghi rõ tình trạng lỗi nhẹ hoặc thời gian sử dụng.' },
];

async function main() {
  const isReset = process.argv.includes('--reset');

  loadEnvFile(path.join(BACKEND_DIR, '.env'));
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('❌ Không tìm thấy biến DATABASE_URL trong backend/.env hoặc môi trường.');
    process.exit(1);
  }

  const isLocalNoSsl =
    /sslmode=disable/i.test(databaseUrl) ||
    /@(localhost|127\.0\.0\.1|postgres)(:\d+)?\//i.test(databaseUrl);

  const client = new Client({
    connectionString: databaseUrl,
    ssl: isLocalNoSsl ? false : { rejectUnauthorized: false },
  });

  await client.connect();
  console.log('✅ Đã kết nối PostgreSQL thành công.');

  const rng = createRng(20261217);

  try {
    await client.query('BEGIN');

    if (isReset) {
      console.log('🧹 Chế độ --reset: đang xóa riêng dữ liệu demo (*@demo.tnu.edu.vn)...');
      await client.query(
        `DELETE FROM "reports"
         WHERE "reporterId" IN (SELECT id::text FROM "users" WHERE email LIKE $1)
            OR "productId" IN (
              SELECT p.id::text FROM "products" p
              JOIN "users" u ON u.id = p."userId"
              WHERE u.email LIKE $1
            )`,
        [`%@${DEMO_EMAIL_DOMAIN}`],
      );
      await client.query(
        `DELETE FROM "ai_chat_messages"
         WHERE "userId" IN (SELECT id FROM "users" WHERE email LIKE $1)
            OR "sessionId" LIKE 'demo-session-%'`,
        [`%@${DEMO_EMAIL_DOMAIN}`],
      );
      const delUsers = await client.query(
        `DELETE FROM "users" WHERE email LIKE $1`,
        [`%@${DEMO_EMAIL_DOMAIN}`],
      );
      console.log(`   → Đã xóa ${delUsers.rowCount} tài khoản demo và toàn bộ dữ liệu liên kết.`);
    }

    // 1. Đảm bảo 06 danh mục & 12 trường/khu vực chuẩn luôn tồn tại
    for (const cat of CATEGORIES) {
      await client.query(
        `INSERT INTO "categories" ("id", "name", "slug", "icon", "isActive")
         VALUES ($1, $2, $3, $4, true)
         ON CONFLICT ("name") DO NOTHING`,
        [deterministicUuid(`cat:${cat.slug}`), cat.name, cat.slug, cat.icon],
      );
    }
    for (const uni of UNIVERSITIES) {
      await client.query(
        `INSERT INTO "campuses" ("id", "name", "type", "address", "isActive")
         VALUES ($1, $2, 'university', $3, true)
         ON CONFLICT ("name") DO NOTHING`,
        [deterministicUuid(`campus:uni:${uni.code}`), uni.name, uni.address],
      );
    }
    for (const area of AREAS) {
      await client.query(
        `INSERT INTO "campuses" ("id", "name", "type", "address", "isActive")
         VALUES ($1, $2, 'area', $3, true)
         ON CONFLICT ("name") DO NOTHING`,
        [deterministicUuid(`campus:area:${area.name}`), area.name, area.address],
      );
    }

    // 2. Nạp 50 tài khoản sinh viên TNU
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD_PLAIN, 10);
    const demoUsers = [];

    for (let i = 1; i <= TOTAL_USERS; i++) {
      const uni = UNIVERSITIES[(i - 1) % UNIVERSITIES.length];
      const area = uni.preferredAreas[(i - 1) % uni.preferredAreas.length];
      const isFemale = i % 2 === 0;
      const fullName = `${pick(rng, LAST_NAMES)} ${pick(rng, isFemale ? MIDDLE_NAMES_F : MIDDLE_NAMES_M)} ${pick(rng, isFemale ? FIRST_NAMES_F : FIRST_NAMES_M)}`;
      const padded = String(i).padStart(2, '0');
      const email = `sv${padded}@${DEMO_EMAIL_DOMAIN}`;
      const cohort = 20 + (i % 5); // K20 - K24
      const studentId = `${uni.code}${cohort}${String(1000 + i).padStart(4, '0')}`;
      const phonePrefixes = ['098', '097', '096', '091', '035', '038', '086'];
      const phone = `${phonePrefixes[i % phonePrefixes.length]}${String(1200000 + i * 13579).slice(0, 7)}`;
      const isVerified = i <= 35; // 35 đã duyệt tích xanh, 15 chưa duyệt
      const createdAt = daysAgo(randInt(rng, 25, 120), randInt(rng, 0, 23));
      const id = deterministicUuid(`user:${email}`);

      const userObj = {
        id,
        email,
        fullName,
        studentId,
        university: uni.name,
        uniCode: uni.code,
        area,
        phone,
        isVerified,
        studentCardPath: `demo-cards/card-${padded}.jpg`,
        createdAt,
      };
      demoUsers.push(userObj);

      await client.query(
        `INSERT INTO "users" (
          "id", "email", "passwordHash", "fullName", "studentId",
          "university", "area", "phone", "studentCardPath", "avatarUrl",
          "isVerified", "rating", "role", "isBanned", "banReason", "createdAt"
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'student',false,NULL,$13)
        ON CONFLICT ("email") DO NOTHING`,
        [
          id,
          email,
          passwordHash,
          fullName,
          studentId,
          uni.name,
          area,
          phone,
          i <= 45 ? userObj.studentCardPath : null,
          null,
          isVerified,
          5.0,
          createdAt,
        ],
      );
    }

    // Lấy lại id thật từ DB phòng trường hợp chạy lại trên DB đã có sẵn email demo
    const { rows: existingUserRows } = await client.query(
      `SELECT id, email FROM "users" WHERE email LIKE $1`,
      [`%@${DEMO_EMAIL_DOMAIN}`],
    );
    const emailToId = new Map(existingUserRows.map((r) => [r.email, r.id]));
    for (const u of demoUsers) {
      if (emailToId.has(u.email)) {
        u.id = emailToId.get(u.email);
      }
    }

    // 3. Nạp 45 bản ghi student_verifications (35 approved, 7 pending, 3 rejected)
    let insertedVerifications = 0;
    for (let i = 0; i < 45; i++) {
      const u = demoUsers[i];
      let status = 'approved';
      let adminNote = 'Thẻ sinh viên hợp lệ, khớp thông tin trường thuộc ĐHTN.';
      if (i >= 35 && i < 42) {
        status = 'pending';
        adminNote = null;
      } else if (i >= 42) {
        status = 'rejected';
        adminNote = 'Ảnh thẻ hơi mờ phần MSSV, vui lòng chụp lại rõ nét hơn.';
      }
      const ocrResult = {
        isValidStudentCard: status !== 'rejected',
        fullName: u.fullName,
        studentId: u.studentId,
        university: u.uniCode,
        reason: status === 'rejected' ? 'Ảnh thiếu sáng, khó đọc MSSV.' : 'Nhận diện thành công thẻ sinh viên TNU.',
      };
      const verId = deterministicUuid(`verification:${u.email}`);
      const res = await client.query(
        `INSERT INTO "student_verifications" (
          "id", "userId", "studentId", "university", "cardImagePath",
          "ocrResult", "status", "adminNote", "createdAt", "updatedAt"
        ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10)
        ON CONFLICT ("id") DO NOTHING`,
        [
          verId,
          u.id,
          u.studentId,
          u.university,
          u.studentCardPath,
          JSON.stringify(ocrResult),
          status,
          adminNote,
          u.createdAt,
          new Date(u.createdAt.getTime() + 3600 * 1000),
        ],
      );
      insertedVerifications += res.rowCount;
    }

    // 4. Nạp 250 tin đăng đồ cũ trải đều trên đúng 06 danh mục
    const demoProducts = [];
    let productSeq = 0;
    let insertedProducts = 0;

    for (const cat of CATEGORIES) {
      const templates = PRODUCT_CATALOG[cat.name];
      for (let j = 0; j < cat.count; j++) {
        productSeq++;
        const tpl = templates[j % templates.length];
        const seller = demoUsers[(productSeq * 3 + j) % demoUsers.length];
        const cond = CONDITIONS[(productSeq + j) % CONDITIONS.length];
        const suffix = j >= templates.length ? ` - ${TITLE_SUFFIXES[(j + productSeq) % TITLE_SUFFIXES.length]}` : '';
        const title = `${tpl.name}${suffix}`;

        const ratio = cond.ratioMin + rng() * (cond.ratioMax - cond.ratioMin);
        const step = tpl.newPrice >= 1000000 ? 50000 : tpl.newPrice >= 300000 ? 10000 : 5000;
        const suggestedPrice = roundToStep(tpl.newPrice * ratio, step);
        const price = roundToStep(suggestedPrice * (0.9 + rng() * 0.2), step);
        const suggestedMin = roundToStep(suggestedPrice * 0.85, step);
        const suggestedMax = roundToStep(suggestedPrice * 1.15, step);
        const dbAvg = roundToStep(suggestedPrice * (0.95 + rng() * 0.1), step);
        const dbMin = roundToStep(dbAvg * 0.72, step);
        const dbMax = roundToStep(dbAvg * 1.32, step);

        const aiMetadata = {
          suggestedPrice,
          suggestedMin,
          suggestedMax,
          priceRange: { min: suggestedMin, max: suggestedMax },
          comparableCount: randInt(rng, 4, 28),
          minPrice: dbMin,
          avgPrice: dbAvg,
          maxPrice: dbMax,
          referenceNewPrice: tpl.newPrice,
          depreciationNote: cond.note,
          reason: `Định giá tham khảo dựa trên giá mới thị trường và ${cat.name} tương tự tại cụm ĐH Thái Nguyên.`,
          provider: productSeq % 5 === 0 ? 'groq' : 'gemini',
          model: productSeq % 5 === 0 ? 'llama-3.3-70b-versatile' : 'gemini-3.5-flash-lite',
          marketSources: [],
        };

        // Phân bổ trạng thái đều trên cả 06 danh mục: 45 Đã bán, 35 Đã giữ chỗ, 170 Đang bán
        const slot = (productSeq - 1) % 50;
        let status = 'Đang bán';
        let buyer = null;
        if (slot < 9) {
          status = 'Đã bán';
        } else if (slot < 16) {
          status = 'Đã giữ chỗ';
        }
        if (status !== 'Đang bán') {
          buyer = demoUsers[(demoUsers.indexOf(seller) + 7 + (productSeq % 11)) % demoUsers.length];
        }

        // Phân bổ kiểm duyệt: 242 approved, 5 flagged, 3 hidden (2 có khiếu nại)
        let moderationStatus = 'approved';
        let moderationReason = null;
        let appealStatus = 'none';
        let appealReason = null;
        let appealedAt = null;
        if (status === 'Đang bán' && productSeq >= 243 && productSeq <= 247) {
          moderationStatus = 'flagged';
          moderationReason = 'Cần kiểm tra lại giá niêm yết so với mô tả sản phẩm.';
        } else if (status === 'Đang bán' && productSeq >= 248) {
          moderationStatus = 'hidden';
          moderationReason = 'Tin đăng bị tạm ẩn do thiếu ảnh chụp thực tế sản phẩm.';
          if (productSeq >= 249) {
            appealStatus = 'pending';
            appealReason = 'Mình đã bổ sung thông tin rõ ràng, nhờ admin xem xét mở lại tin giúp mình.';
            appealedAt = daysAgo(randInt(rng, 1, 3), randInt(rng, 1, 12));
          }
        }

        const street = pick(rng, AREA_STREETS[seller.area]);
        const location = `${street}, TP. Thái Nguyên`;
        const createdAt = daysAgo(randInt(rng, 0, 58), randInt(rng, 0, 23));
        const description = `${tpl.desc} Khu vực xem đồ: ${location}. Ưu tiên sinh viên ${seller.uniCode} và các trường lân cận đến xem trực tiếp.`;
        const prodId = deterministicUuid(`product:${productSeq}`);

        const prodObj = {
          id: prodId,
          seq: productSeq,
          title,
          price,
          category: cat.name,
          condition: cond.label,
          location,
          campus: seller.uniCode,
          status,
          moderationStatus,
          seller,
          buyer,
          createdAt,
        };
        demoProducts.push(prodObj);

        const res = await client.query(
          `INSERT INTO "products" (
            "id", "title", "price", "category", "condition", "location", "campus",
            "sellerName", "sellerPhone", "description", "images", "status",
            "moderationStatus", "moderationReason", "appealStatus", "appealReason",
            "appealNote", "appealedAt", "ai_metadata", "createdAt", "userId", "buyerId"
          ) VALUES (
            $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::text[],$12,
            $13,$14,$15,$16,NULL,$17,$18::jsonb,$19,$20,$21
          )
          ON CONFLICT ("id") DO NOTHING`,
          [
            prodId,
            title,
            price,
            cat.name,
            cond.label,
            location,
            seller.uniCode,
            seller.fullName,
            seller.phone,
            description,
            [tpl.img],
            status,
            moderationStatus,
            moderationReason,
            appealStatus,
            appealReason,
            appealedAt,
            JSON.stringify(aiMetadata),
            createdAt,
            seller.id,
            buyer ? buyer.id : null,
          ],
        );
        insertedProducts += res.rowCount;
      }
    }

    // 5. Nạp 45 hội thoại & ~190 tin nhắn chat 1-1
    let insertedConversations = 0;
    let insertedMessages = 0;
    for (let i = 0; i < 45; i++) {
      const prod = demoProducts[(i * 5) % demoProducts.length];
      const buyer =
        prod.buyer ||
        demoUsers[(demoUsers.indexOf(prod.seller) + 5 + (i % 13)) % demoUsers.length];
      if (buyer.id === prod.seller.id) continue;

      const script = CHAT_SCRIPTS[i % CHAT_SCRIPTS.length];
      const convStart = new Date(prod.createdAt.getTime() + randInt(rng, 2, 48) * 3600 * 1000);
      const lastMsgAt = new Date(convStart.getTime() + (script.length - 1) * 18 * 60 * 1000);
      const convId = deterministicUuid(`conv:${i}`);

      const convRes = await client.query(
        `INSERT INTO "conversations" (
          "id", "productId", "buyerId", "sellerId", "lastMessageText",
          "lastMessageAt", "createdAt", "updatedAt"
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        ON CONFLICT ("id") DO NOTHING`,
        [
          convId,
          prod.id,
          buyer.id,
          prod.seller.id,
          script[script.length - 1],
          lastMsgAt,
          convStart,
          lastMsgAt,
        ],
      );
      insertedConversations += convRes.rowCount;

      for (let m = 0; m < script.length; m++) {
        const sender = m % 2 === 0 ? buyer : prod.seller;
        const msgAt = new Date(convStart.getTime() + m * 18 * 60 * 1000);
        const msgId = deterministicUuid(`msg:${i}:${m}`);
        const isRead = m < script.length - 1 || i % 3 !== 0;
        const msgRes = await client.query(
          `INSERT INTO "messages" (
            "id", "conversationId", "senderId", "content", "imageUrl", "isRead", "createdAt"
          ) VALUES ($1,$2,$3,$4,NULL,$5,$6)
          ON CONFLICT ("id") DO NOTHING`,
          [msgId, convId, sender.id, script[m], isRead, msgAt],
        );
        insertedMessages += msgRes.rowCount;
      }
    }

    // 6. Nạp 45 đánh giá uy tín (1-5 sao) cho các giao dịch Đã bán
    let insertedReviews = 0;
    const soldProducts = demoProducts.filter((p) => p.status === 'Đã bán' && p.buyer);
    for (let i = 0; i < soldProducts.length; i++) {
      const prod = soldProducts[i];
      let rating = 5;
      let comment = REVIEW_COMMENTS_POSITIVE[i % REVIEW_COMMENTS_POSITIVE.length];
      if (i % 15 === 14) {
        rating = 2;
        comment = REVIEW_COMMENTS_LOW[0];
      } else if (i % 7 === 6) {
        rating = 3;
        comment = REVIEW_COMMENTS_NEUTRAL[i % REVIEW_COMMENTS_NEUTRAL.length];
      } else if (i % 3 === 0) {
        rating = 4;
      }
      const revId = deterministicUuid(`review:${prod.seq}`);
      const revAt = new Date(prod.createdAt.getTime() + randInt(rng, 24, 96) * 3600 * 1000);
      const res = await client.query(
        `INSERT INTO "reviews" (
          "id", "productId", "reviewerId", "revieweeId", "rating", "comment", "createdAt"
        ) VALUES ($1,$2,$3,$4,$5,$6,$7)
        ON CONFLICT ("productId", "reviewerId") DO NOTHING`,
        [revId, prod.id, prod.buyer.id, prod.seller.id, rating, comment, revAt],
      );
      insertedReviews += res.rowCount;
    }

    // Cập nhật lại điểm rating trung bình cho các tài khoản demo đã được đánh giá
    await client.query(
      `UPDATE "users" u
       SET "rating" = sub.avg_rating
       FROM (
         SELECT "revieweeId", ROUND(AVG("rating")::numeric, 2) AS avg_rating
         FROM "reviews"
         GROUP BY "revieweeId"
       ) sub
       WHERE u.id = sub."revieweeId" AND u.email LIKE $1`,
      [`%@${DEMO_EMAIL_DOMAIN}`],
    );

    // 7. Nạp 15 báo cáo vi phạm (pending / resolved / dismissed)
    let insertedReports = 0;
    for (let i = 0; i < 15; i++) {
      const prod = demoProducts[85 + i * 7];
      const reporter = demoUsers[(demoUsers.indexOf(prod.seller) + 9) % demoUsers.length];
      const tpl = REPORT_REASONS[i % REPORT_REASONS.length];
      const status = i < 8 ? 'pending' : i < 12 ? 'resolved' : 'dismissed';
      const repId = deterministicUuid(`report:${i}`);
      const repAt = daysAgo(randInt(rng, 0, 14), randInt(rng, 0, 23));
      const res = await client.query(
        `INSERT INTO "reports" (
          "id", "productId", "productTitle", "reporterId", "reporterName",
          "reason", "details", "status", "createdAt"
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        ON CONFLICT ("id") DO NOTHING`,
        [repId, prod.id, prod.title, reporter.id, reporter.fullName, tpl.reason, tpl.details, status, repAt],
      );
      insertedReports += res.rowCount;
    }

    // 8. Nạp 80 tin yêu thích (favorites)
    let insertedFavorites = 0;
    const activeProducts = demoProducts.filter((p) => p.status === 'Đang bán' && p.moderationStatus === 'approved');
    for (let i = 0; i < 80; i++) {
      const prod = activeProducts[(i * 2) % activeProducts.length];
      const user = demoUsers[(demoUsers.indexOf(prod.seller) + 3 + (i % 19)) % demoUsers.length];
      if (user.id === prod.seller.id) continue;
      const favId = deterministicUuid(`fav:${i}`);
      const res = await client.query(
        `INSERT INTO "favorites" ("id", "userId", "productId", "createdAt")
         VALUES ($1,$2,$3,$4)
         ON CONFLICT ("userId", "productId") DO NOTHING`,
        [favId, user.id, prod.id, daysAgo(randInt(rng, 0, 30), randInt(rng, 0, 23))],
      );
      insertedFavorites += res.rowCount;
    }

    // 9. Nạp 10 cặp hỏi đáp mẫu trong ai_chat_messages (20 bản ghi)
    let insertedAiChats = 0;
    const samplePrompts = [
      { q: 'Tìm giáo trình CNTT dưới 100k gần ICTU', cat: 'Giáo trình/Sách' },
      { q: 'Có nồi cơm điện hoặc quạt cũ dưới 300k khu Quyết Thắng không?', cat: 'Đồ phòng trọ' },
      { q: 'Tìm bàn học gấp gọn hoặc ghế xoay gần Tân Thịnh', cat: 'Bàn ghế' },
      { q: 'Gợi ý xe đạp đi học dưới 2 triệu gần TUAF', cat: 'Xe đạp' },
      { q: 'Có tai nghe hoặc chuột không dây dưới 500k không?', cat: 'Đồ điện tử' },
      { q: 'Tìm balo laptop chống sốc 15.6 inch', cat: 'Thời trang' },
      { q: 'Có máy tính Casio fx-580VN X cũ không?', cat: 'Đồ điện tử' },
      { q: 'Tìm bếp từ đơn sinh viên gần TNUE', cat: 'Đồ phòng trọ' },
      { q: 'Có giáo trình kinh tế vi mô gần TUEBA không?', cat: 'Giáo trình/Sách' },
      { q: 'Gợi ý áo khoác gió mùa đông cho sinh viên', cat: 'Thời trang' },
    ];
    for (let i = 0; i < samplePrompts.length; i++) {
      const sp = samplePrompts[i];
      const u = demoUsers[i];
      const sessionId = `demo-session-${String(i + 1).padStart(2, '0')}`;
      const matched = activeProducts.filter((p) => p.category === sp.cat).slice(0, 3);
      const t0 = daysAgo(randInt(rng, 1, 20), randInt(rng, 1, 20));
      const r1 = await client.query(
        `INSERT INTO "ai_chat_messages" (
          "id", "userId", "sessionId", "role", "content", "recommendedProductIds", "metadata", "createdAt"
        ) VALUES ($1,$2,$3,'user',$4,NULL,$5::jsonb,$6)
        ON CONFLICT ("id") DO NOTHING`,
        [deterministicUuid(`aichat:${i}:u`), u.id, sessionId, sp.q, JSON.stringify({ source: 'demo-seed' }), t0],
      );
      const r2 = await client.query(
        `INSERT INTO "ai_chat_messages" (
          "id", "userId", "sessionId", "role", "content", "recommendedProductIds", "metadata", "createdAt"
        ) VALUES ($1,$2,$3,'assistant',$4,$5::jsonb,$6::jsonb,$7)
        ON CONFLICT ("id") DO NOTHING`,
        [
          deterministicUuid(`aichat:${i}:a`),
          u.id,
          sessionId,
          `Mình tìm thấy ${matched.length} sản phẩm phù hợp trong danh mục ${sp.cat} đang bán trên TNU Market. Bạn xem chi tiết bên dưới nhé!`,
          JSON.stringify(matched.map((m) => m.id)),
          JSON.stringify({ provider: 'gemini', model: 'gemini-3.5-flash-lite', source: 'demo-seed' }),
          new Date(t0.getTime() + 3000),
        ],
      );
      insertedAiChats += r1.rowCount + r2.rowCount;
    }

    await client.query('COMMIT');

    // Thống kê tổng quan dữ liệu demo hiện có
    const { rows: summaryUsers } = await client.query(
      `SELECT COUNT(*)::int AS total FROM "users" WHERE email LIKE $1`,
      [`%@${DEMO_EMAIL_DOMAIN}`],
    );
    const { rows: summaryProducts } = await client.query(
      `SELECT p.status, COUNT(*)::int AS total
       FROM "products" p JOIN "users" u ON u.id = p."userId"
       WHERE u.email LIKE $1
       GROUP BY p.status ORDER BY p.status`,
      [`%@${DEMO_EMAIL_DOMAIN}`],
    );
    const { rows: summaryCats } = await client.query(
      `SELECT p.category, COUNT(*)::int AS total
       FROM "products" p JOIN "users" u ON u.id = p."userId"
       WHERE u.email LIKE $1
       GROUP BY p.category ORDER BY p.category`,
      [`%@${DEMO_EMAIL_DOMAIN}`],
    );

    console.log('\n🎉 Hoàn tất nạp dữ liệu thử nghiệm định lượng (PI 4.1)!');
    console.log(`   - Tài khoản sinh viên demo hiện có : ${summaryUsers[0].total} (mật khẩu mặc định: ${DEMO_PASSWORD_PLAIN})`);
    console.log(`   - Bản ghi xác thực thẻ mới nạp     : ${insertedVerifications}`);
    console.log(`   - Tin đăng đồ cũ mới nạp           : ${insertedProducts}`);
    console.log(`   - Hội thoại mới nạp                : ${insertedConversations}`);
    console.log(`   - Tin nhắn chat mới nạp            : ${insertedMessages}`);
    console.log(`   - Đánh giá uy tín mới nạp          : ${insertedReviews}`);
    console.log(`   - Báo cáo vi phạm mới nạp          : ${insertedReports}`);
    console.log(`   - Tin yêu thích mới nạp            : ${insertedFavorites}`);
    console.log(`   - Lịch sử AI chat mới nạp          : ${insertedAiChats}`);
    console.log('\n📊 Phân bổ tin đăng demo theo trạng thái:');
    for (const r of summaryProducts) {
      console.log(`   • ${r.status}: ${r.total}`);
    }
    console.log('\n📊 Phân bổ tin đăng demo theo danh mục:');
    for (const r of summaryCats) {
      console.log(`   • ${r.category}: ${r.total}`);
    }
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Lỗi khi nạp dữ liệu demo (đã rollback):', err.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main();
