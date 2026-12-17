import React from 'react';
import type { Product } from '../types';
import { Heart, MapPin, CheckCircle, GraduationCap } from 'lucide-react';
import { getProductStatusBadgeClass } from '../constants/tnu';

interface ProductCardProps {
  product: Product;
  isFavorite: boolean;
  onToggleFavorite: (product: Product, e: React.MouseEvent) => void;
  onSelect: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isFavorite,
  onToggleFavorite,
  onSelect,
}) => {
  const isSold = product.status === 'Đã bán';
  const isReserved = product.status === 'Đã giữ chỗ';

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(price);
  };

  const formatCampus = (campus: string) => {
    if (!campus) return '';
    if (campus.startsWith('ĐH ')) return campus;
    if (campus.startsWith('ĐH')) return `ĐH ${campus.slice(2).trim()}`;
    return `ĐH ${campus}`;
  };

  return (
    <div
      onClick={() => onSelect(product)}
      className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col cursor-pointer group"
    >
      {/* Image container */}
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        <img
          src={product.images?.[0] || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600'}
          alt={product.title}
          className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ${isSold ? 'opacity-60' : ''}`}
          loading="lazy"
        />
        {isSold && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/25 backdrop-blur-[1px]">
            <span className="bg-slate-700 text-white text-xs sm:text-sm font-extrabold px-4 py-1.5 rounded-xl shadow-lg tracking-wider uppercase transform -rotate-6 border-2 border-white">
              ĐÃ BÁN
            </span>
          </div>
        )}
        {isReserved && (
          <div className="absolute bottom-3 left-3">
            <span className="bg-amber-500 text-white text-[11px] font-extrabold px-2.5 py-1 rounded-lg shadow-md tracking-wide uppercase border border-amber-200">
              ĐÃ GIỮ CHỖ
            </span>
          </div>
        )}
        {/* Status Badge */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5 items-start">
          <span className="bg-emerald-600 text-white text-xs font-semibold px-2.5 py-1 rounded-lg shadow-sm">
            {product.category}
          </span>
          <span className="bg-slate-900/80 backdrop-blur-md text-white text-[11px] font-medium px-2 py-0.5 rounded-md">
            {product.condition}
          </span>
        </div>

        {/* Favorite Button */}
        <button
          onClick={(e) => onToggleFavorite(product, e)}
          className={`absolute top-3 right-3 p-2 rounded-full backdrop-blur-md transition-colors ${
            isFavorite
              ? 'bg-red-500 text-white shadow-md'
              : 'bg-white/80 text-slate-700 hover:bg-white'
          }`}
          title={isFavorite ? 'Bỏ yêu thích' : 'Lưu yêu thích'}
        >
          <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Content */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className={`font-bold text-lg ${isSold ? 'text-slate-400 line-through' : 'text-emerald-700'}`}>
              {formatPrice(product.price)}
            </span>
            <span className={`text-xs px-2 py-0.5 rounded-md font-bold border shrink-0 ${getProductStatusBadgeClass(product.status)}`}>
              {product.status}
            </span>
          </div>

          <h3 className="font-semibold text-slate-900 line-clamp-2 break-words text-sm sm:text-base mb-2 group-hover:text-emerald-600 transition-colors">
            {product.title}
          </h3>
        </div>

        <div>
          {/* Campus & Location */}
          <div className="space-y-1 mb-3 text-xs text-slate-500">
            <div className="flex items-center gap-1.5 font-medium text-emerald-800 bg-emerald-50 px-2 py-1 rounded-lg w-fit">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>{formatCampus(product.campus)}</span>
            </div>
            <div className="flex items-center gap-1.5 truncate">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span className="truncate">{product.location}</span>
            </div>
          </div>

          {/* Seller Footer */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <div className="flex items-center gap-1 text-slate-700 font-medium truncate">
              <span className="truncate">{product.sellerName}</span>
              {(product as any).isSellerVerified === true && (
                <span title="Sinh viên TNU đã xác thực" className="inline-flex items-center">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                </span>
              )}
            </div>
            <span className="text-slate-400 shrink-0">
              {new Date(product.createdAt).toLocaleDateString('vi-VN')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
