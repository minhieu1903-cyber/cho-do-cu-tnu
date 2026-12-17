export const VN_PHONE_REGEX = /^0\d{9}$/;

/**
 * Che số điện thoại, chỉ giữ đúng 4 chữ số/ký tự đầu tiên và thay phần còn lại bằng dấu *.
 * Ví dụ: "0987654321" -> "0987******"
 */
export function maskPhone(phone?: string | null): string | null {
  if (phone === undefined || phone === null) {
    return null;
  }
  const clean = String(phone).trim();
  if (!clean) {
    return null;
  }
  if (clean.length <= 4) {
    return '*'.repeat(clean.length);
  }
  return `${clean.slice(0, 4)}${'*'.repeat(clean.length - 4)}`;
}

/**
 * Chuẩn hóa cờ showPhone nhận từ JSON hoặc multipart/form-data.
 */
export function parseShowPhone(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0' || normalized === '') return false;
  }
  if (typeof value === 'number') {
    return value === 1;
  }
  return fallback;
}

/**
 * Áp dụng quy tắc Privacy by Design & Least Privilege cho sellerPhone của tin đăng:
 * - Chính chủ tin: trả SĐT gốc để xem và chỉnh sửa.
 * - Quản trị viên (không phải chính chủ): showPhone=false -> null; showPhone=true -> 0987******.
 * - Khách chưa đăng nhập: showPhone=false -> null; showPhone=true -> 0987******.
 * - Sinh viên đã đăng nhập (không phải chủ tin/admin): showPhone=false -> null; showPhone=true -> SĐT gốc.
 */
export function resolveVisibleSellerPhone(
  product: {
    sellerPhone?: string | null;
    showPhone?: boolean | null;
    userId?: string | number | null;
  },
  viewer?: { id?: string | number | null; role?: string | null } | null,
): string | null {
  const rawPhone =
    typeof product.sellerPhone === 'string' && product.sellerPhone.trim().length > 0
      ? product.sellerPhone.trim()
      : null;

  if (!rawPhone) {
    return null;
  }

  const isOwner = Boolean(
    viewer?.id !== undefined &&
      viewer?.id !== null &&
      product.userId !== undefined &&
      product.userId !== null &&
      String(viewer.id) === String(product.userId),
  );

  if (isOwner) {
    return rawPhone;
  }

  if (product.showPhone !== true) {
    return null;
  }

  if (viewer?.role === 'admin' || !viewer?.id) {
    return maskPhone(rawPhone);
  }

  return rawPhone;
}
