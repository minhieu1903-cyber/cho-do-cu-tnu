import { CampusType } from './campus.entity.js';

export const INITIAL_CATEGORIES: {
  name: string;
  slug: string;
  icon: string;
  isActive: boolean;
}[] = [
  {
    name: 'Giáo trình/Sách',
    slug: 'giao-trinh-sach',
    icon: 'BookOpen',
    isActive: true,
  },
  {
    name: 'Đồ phòng trọ',
    slug: 'do-phong-tro',
    icon: 'Home',
    isActive: true,
  },
  {
    name: 'Bàn ghế',
    slug: 'ban-ghe',
    icon: 'Armchair',
    isActive: true,
  },
  {
    name: 'Xe đạp',
    slug: 'xe-dap',
    icon: 'Bike',
    isActive: true,
  },
  {
    name: 'Đồ điện tử',
    slug: 'do-dien-tu',
    icon: 'Laptop',
    isActive: true,
  },
  {
    name: 'Thời trang',
    slug: 'thoi-trang',
    icon: 'Shirt',
    isActive: true,
  },
];

export const INITIAL_CAMPUSES: {
  name: string;
  type: CampusType;
  address: string;
  isActive: boolean;
}[] = [
  {
    name: 'ĐH CNTT&TT - ICTU',
    type: 'university',
    address: 'Đường Z115, Xã Quyết Thắng, TP. Thái Nguyên',
    isActive: true,
  },
  {
    name: 'ĐH Kinh tế & QTKD - TUEBA',
    type: 'university',
    address: 'Phường Tân Thịnh, TP. Thái Nguyên',
    isActive: true,
  },
  {
    name: 'ĐH Sư phạm - TNUE',
    type: 'university',
    address: 'Số 20 Lương Ngọc Quyến, Phường Quang Trung, TP. Thái Nguyên',
    isActive: true,
  },
  {
    name: 'ĐH Khoa học - TNUS',
    type: 'university',
    address: 'Phường Tân Thịnh, TP. Thái Nguyên',
    isActive: true,
  },
  {
    name: 'ĐH Y Dược - TUMP',
    type: 'university',
    address: 'Số 284 Lương Ngọc Quyến, Phường Quang Trung, TP. Thái Nguyên',
    isActive: true,
  },
  {
    name: 'ĐH Nông Lâm - TUAF',
    type: 'university',
    address: 'Tổ 10, Xã Quyết Thắng, TP. Thái Nguyên',
    isActive: true,
  },
  {
    name: 'ĐH Kỹ thuật Công nghiệp - TNUT',
    type: 'university',
    address: 'Số 666 Đường 3/2, Phường Tích Lương, TP. Thái Nguyên',
    isActive: true,
  },
  {
    name: 'Quyết Thắng',
    type: 'area',
    address: 'Khu vực trọ sinh viên Xã Quyết Thắng, TP. Thái Nguyên',
    isActive: true,
  },
  {
    name: 'Tân Thịnh',
    type: 'area',
    address: 'Khu vực trọ sinh viên Phường Tân Thịnh, TP. Thái Nguyên',
    isActive: true,
  },
  {
    name: 'Quang Trung',
    type: 'area',
    address: 'Khu vực trọ sinh viên Phường Quang Trung, TP. Thái Nguyên',
    isActive: true,
  },
  {
    name: 'Z115',
    type: 'area',
    address: 'Khu vực đường Z115, gần ĐH CNTT&TT - ICTU, TP. Thái Nguyên',
    isActive: true,
  },
  {
    name: 'Thịnh Đán',
    type: 'area',
    address: 'Khu vực trọ sinh viên Phường Thịnh Đán, TP. Thái Nguyên',
    isActive: true,
  },
];
