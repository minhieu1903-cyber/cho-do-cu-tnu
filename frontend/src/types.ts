export interface Product {
  id: string;
  title: string;
  price: number;
  category: string;
  condition: string;
  location: string;
  campus: string;
  sellerName: string;
  sellerPhone?: string;
  isSellerVerified?: boolean;
  description: string;
  images: string[];
  status: 'Đang bán' | 'Đã giữ chỗ' | 'Đã bán';
  createdAt: string;
}

export interface FilterState {
  category: string;
  campus: string;
  search: string;
  verifiedOnly: boolean;
  sortBy: 'newest' | 'price-asc' | 'price-desc';
}
