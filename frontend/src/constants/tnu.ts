import type { CampusItem, CategoryItem, ProductStatus } from '../types';

export interface Campus {
  code: string;
  id?: string;
  label: string;
}

export const DEFAULT_CATEGORIES: string[] = [
  'Giáo trình/Sách',
  'Đồ phòng trọ',
  'Bàn ghế',
  'Xe đạp',
  'Đồ điện tử',
  'Thời trang',
];

export const TNU_CAMPUSES: Campus[] = [
  { code: 'ictu', id: 'ictu', label: 'ĐH CNTT&TT - ICTU' },
  { code: 'tueba', id: 'tueba', label: 'ĐH Kinh tế & QTKD - TUEBA' },
  { code: 'tnue', id: 'tnue', label: 'ĐH Sư phạm - TNUE' },
  { code: 'tnus', id: 'tnus', label: 'ĐH Khoa học - TNUS' },
  { code: 'tump', id: 'tump', label: 'ĐH Y Dược - TUMP' },
  { code: 'tuaf', id: 'tuaf', label: 'ĐH Nông Lâm - TUAF' },
  { code: 'tnut', id: 'tnut', label: 'ĐH Kỹ thuật Công nghiệp - TNUT' },
];

export const TNU_AREAS = [
  'Quyết Thắng',
  'Tân Thịnh',
  'Quang Trung',
  'Z115',
  'Thịnh Đán',
];

export const FILTER_AREAS = [
  'Quyết Thắng',
  'Tân Thịnh',
  'Quang Trung',
  'Z115',
  'Thịnh Đán',
  'Tích Lương',
  'Hoàng Văn Thụ',
  'Đồng Quang',
  'Khác',
];

export const PRODUCT_CONDITION_OPTIONS = [
  'Mới 99% (Likenew / Fullbox)',
  'Mới 90 - 95% (Ít dùng)',
  'Đã qua sử dụng (80 - 85%)',
  'Cũ / Có trầy xước (60 - 75%)',
] as const;

export const DEFAULT_META_CATEGORIES: CategoryItem[] = DEFAULT_CATEGORIES.map((name, idx) => ({
  id: `default-cat-${idx}`,
  name,
  slug: name.toLowerCase(),
  icon: null,
  isActive: true,
}));

export const DEFAULT_META_CAMPUSES: CampusItem[] = [
  ...TNU_CAMPUSES.map((c) => ({
    id: `default-uni-${c.code}`,
    name: c.label,
    type: 'university' as const,
    address: null,
    isActive: true,
  })),
  ...TNU_AREAS.map((area, idx) => ({
    id: `default-area-${idx}`,
    name: area,
    type: 'area' as const,
    address: null,
    isActive: true,
  })),
];

export const PRODUCT_STATUS_OPTIONS: ProductStatus[] = [
  'Đang bán',
  'Đã giữ chỗ',
  'Đã bán',
];

export function getProductStatusBadgeClass(status: string): string {
  switch (status) {
    case 'Đang bán':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
    case 'Đã giữ chỗ':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'Đã bán':
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200/80';
  }
}

export function extractCampusFilterValue(name: string): string {
  const trimmed = name.trim();
  const parenMatch = trimmed.match(/\(([A-Za-z0-9]+)\)\s*$/);
  if (parenMatch && parenMatch[1]) {
    const code = parenMatch[1].trim();
    if (code.length >= 3 && code.toUpperCase() !== 'TNU') return code;
  }
  const dashMatch = trimmed.match(/\s-\s([A-Za-z0-9]{2,10})\s*$/);
  if (dashMatch && dashMatch[1]) {
    const code = dashMatch[1].trim();
    if (code.length >= 3 && code.toUpperCase() !== 'TNU') return code;
  }
  return trimmed;
}
