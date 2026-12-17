export interface Campus {
  code: string;
  id?: string;
  label: string;
}

export const TNU_CAMPUSES: Campus[] = [
  { code: 'ictu', id: 'ictu', label: 'ĐH Công nghệ Thông tin & Truyền thông (ICTU)' },
  { code: 'tuee', id: 'tuee', label: 'ĐH Kinh tế & QTKD (TUEE)' },
  { code: 'tnue', id: 'tnue', label: 'ĐH Sư phạm (TNUE)' },
  { code: 'tnus', id: 'tnus', label: 'ĐH Khoa học (TNUS)' },
  { code: 'tump', id: 'tump', label: 'ĐH Y Dược (TUMP)' },
  { code: 'tuaf', id: 'tuaf', label: 'ĐH Nông Lâm (TUAF)' },
  { code: 'tnut', id: 'tnut', label: 'ĐH Kỹ thuật Công nghiệp (TNUT)' },
  { code: 'other', id: 'other', label: 'Khu vực khác (Thái Nguyên)' },
];

export const TNU_AREAS = [
  'Z115, Tân Thịnh',
  'Khu trọ Quyết Thắng',
  'KTX Đại học Thái Nguyên',
  'Thịnh Đán (gần ĐH Y)',
  'Cổng chính ĐH Sư phạm',
  'Khu vực Đồng Bẩm',
  'Đường Lương Ngọc Quyến',
];
