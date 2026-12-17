# TNU Market — Sàn mua bán đồ cũ sinh viên Đại học Thái Nguyên

Hệ thống web hỗ trợ sinh viên cụm Đại học Thái Nguyên (ICTU, TUEBA, TNUE, TNUS, TUMP, TUAF, TNUT) mua bán, trao đổi đồ cũ, tích hợp AI (Gemini Vision, định giá Hybrid, Chatbot gợi ý sản phẩm) và cơ sở dữ liệu PostgreSQL (Supabase).

## Cấu trúc thư mục

- `backend/` — NestJS API (TypeScript, TypeORM, JWT, Socket.IO, Google GenAI, Supabase Storage)
- `frontend/` — React + Vite + TypeScript + TailwindCSS
- `scripts/` — Script nạp dữ liệu định lượng (`seed-demo.mjs`) và đánh giá AI (`eval-ai-50.mjs`)
- `docker-compose.yml` — Khởi chạy đồng bộ toàn bộ hệ thống cục bộ

## 1. Cấu hình biến môi trường

Sao chép file mẫu trước khi chạy (không commit file `.env` thật lên Git):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

## 2. Chạy bằng Docker Compose

### Chế độ mặc định (kết nối Supabase qua `backend/.env`)

```bash
docker compose up -d --build
```

- Frontend (Nginx + SPA fallback + gzip): `http://localhost:5173` (đổi bằng biến `FRONTEND_PORT`)
- Backend API: `http://localhost:3000/api` (đổi bằng biến `BACKEND_PORT`)
- Healthcheck Backend: `GET http://localhost:3000/api/health`

Truyền `VITE_API_URL` tùy chỉnh khi build frontend:

```bash
VITE_API_URL=http://localhost:3000 docker compose up -d --build
```

### Chế độ dự phòng kèm PostgreSQL cục bộ

```bash
docker compose --profile local-db up -d --build
```

> **Lưu ý:** `backend/src/app.module.ts` hiện cấu hình `ssl: { rejectUnauthorized: false }` để tương thích Supabase PostgreSQL. Khi chuyển sang container `postgres` cục bộ không bật SSL, cần cấu hình SSL tương ứng cho kết nối PostgreSQL.

Dừng và gỡ container:

```bash
docker compose down
```

### Build riêng image cho Render

- Backend: dùng `backend/Dockerfile` (multi-stage `node:20-alpine`, lắng nghe theo `PORT`, healthcheck `/api/health`).
- Frontend: dùng `frontend/Dockerfile` (multi-stage `node:20-alpine` → `nginx:alpine`, truyền build-arg `VITE_API_URL`).

## 3. Nạp dữ liệu thử nghiệm định lượng (PI 4.1)

Script `scripts/seed-demo.mjs` tự đọc `DATABASE_URL` từ `backend/.env`, an toàn khi chạy lại nhiều lần (không ảnh hưởng tài khoản thật/admin):

- **50 tài khoản sinh viên** (`sv01@demo.tnu.edu.vn` … `sv50@demo.tnu.edu.vn`, mật khẩu `Demo@1234`) phân bổ đều 7 trường ĐHTN + 45 bản ghi `student_verifications`.
- **250 tin đăng đồ cũ** trải đều 06 danh mục, đủ 3 trạng thái (`Đang bán`, `Đã giữ chỗ`, `Đã bán`), kèm `ai_metadata` hợp lệ.
- **> 350 bản ghi tương tác** gồm `conversations` (45), `messages` (~190), `reviews` (45), `reports` (15), `favorites` (80) và `ai_chat_messages` (20).

```bash
# Chạy từ thư mục gốc
node scripts/seed-demo.mjs

# Xóa riêng dữ liệu demo (*@demo.tnu.edu.vn) rồi nạp lại
node scripts/seed-demo.mjs --reset

# Hoặc qua npm script trong backend
npm --prefix backend run seed:demo
npm --prefix backend run seed:demo:reset
```

## 4. Đánh giá thực nghiệm 03 tính năng AI — 50 kịch bản (PI 4.2)

Script `scripts/eval-ai-50.mjs` chạy 50 test case (15 Vision + 15 Hybrid Pricing + 20 Chatbot AI), tự giãn cách request để không vượt rate limit 10 lượt/phút và xuất báo cáo ra `docs/ai-evaluation-report.md`:

```bash
# Đảm bảo backend đang chạy (mặc định http://localhost:3000)
node scripts/eval-ai-50.mjs

# Tùy chỉnh URL và thời gian giãn cách (ms)
API_BASE_URL=http://localhost:3000 node scripts/eval-ai-50.mjs --delay-ms=6500

# Chạy riêng từng nhóm (vision | pricing | chat)
node scripts/eval-ai-50.mjs --only=vision --delay-ms=7000

# Kiểm tra nhanh cấu trúc 50 kịch bản không gọi API
node scripts/eval-ai-50.mjs --dry-run

# Hoặc qua npm script trong backend
npm --prefix backend run eval:ai
```
