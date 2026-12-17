import React from 'react';
import type { Product } from '../types';
import { Heart, MapPin, CheckCircle, GraduationCap } from 'lucide-react';
import { getProductStatusBadgeClass } from '../constants/tnu';

interface ProductCardProps {
  product: Product;
  isFavorite: boolean;
  onToggleFavorite: (product: Product, e: React.MouseEvent) => void;
  onSelect: (product: Product) => void;
  user?: any | null;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isFavorite,
  onToggleFavorite,
  onSelect,
  user,
}) => {
  const isSold = product.status === 'Đã bán';
  const isReserved = product.status === 'Đã giữ chỗ';
  const isAdmin = user?.role === 'admin';
  const isOwner = Boolean(user?.id && product.userId && String(user.id) === String(product.userId));
  const showFavoriteButton = !isAdmin && !isOwner;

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
      className="bg-white rounded-xl sm:rounded-2xl border border-slate-200/80 overflow-hidden hover:shadow-md hover:border-slate-300 transition-all flex flex-col cursor-pointer group min-w-0"
    >
      {/* Image container */}
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        <img
          src={product.images?.[0] || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600'}
          alt={product.title}
          className={`w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 ${isSold ? 'opacity-60 grayscale-[30%]' : ''}`}
          loading="lazy"
        />

        {/* Compact status overlay only when non-active so the photo stays clean */}
        {isSold && (
          <div className="absolute top-1.5 left-1.5 sm:top-2.5 sm:left-2.5">
            <span className="inline-flex items-center bg-slate-900/80 backdrop-blur-xs text-white text-[10px] sm:text-[11px] font-semibold px-1.5 sm:px-2.5 py-0.5 rounded-md sm:rounded-lg">
              Đã bán
            </span>
          </div>
        )}
        {isReserved && (
          <div className="absolute top-1.5 left-1.5 sm:top-2.5 sm:left-2.5">
            <span className="inline-flex items-center bg-amber-600/90 backdrop-blur-xs text-white text-[10px] sm:text-[11px] font-semibold px-1.5 sm:px-2.5 py-0.5 rounded-md sm:rounded-lg">
              Đã giữ chỗ
            </span>
          </div>
        )}

        {/* Favorite Button */}
        {showFavoriteButton && (
          <button
            onClick={(e) => onToggleFavorite(product, e)}
            className={`absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 p-1.5 sm:p-2 rounded-full backdrop-blur-xs transition-colors ${
              isFavorite
                ? 'bg-rose-500 text-white shadow-xs'
                : 'bg-white/85 text-slate-600 hover:bg-white hover:text-rose-500'
            }`}
            title={isFavorite ? 'Bỏ yêu thích' : 'Lưu yêu thích'}
            aria-label={isFavorite ? 'Bỏ yêu thích' : 'Lưu yêu thích'}
          >
            <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isFavorite ? 'fill-current' : ''}`} strokeWidth={1.75} />
          </button>
        )}
      </div>

      {/* Content */}
      <div className="p-2.5 sm:p-4 flex-1 flex flex-col justify-between gap-2 sm:gap-3 min-w-0">
        <div className="space-y-1 sm:space-y-1.5 min-w-0">
          {/* Category & Condition meta row */}
          <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
            <span className="bg-slate-100 text-slate-600 text-[10px] sm:text-[11px] font-medium px-1.5 sm:px-2 py-0.5 rounded-md truncate max-w-full">
              {product.category}
            </span>
            {product.condition && (
              <span className="text-[10px] sm:text-[11px] text-slate-400 truncate max-w-[90px] sm:max-w-[140px]">
                {product.condition}
              </span>
            )}
          </div>

          <h3 className="font-semibold text-slate-900 line-clamp-2 break-words text-sm leading-snug group-hover:text-emerald-700 transition-colors">
            {product.title}
          </h3>

          <div className="flex flex-wrap items-center justify-between gap-1 sm:gap-2 pt-0.5">
            <span className={`tabular-nums font-bold text-sm sm:text-base ${isSold ? 'text-slate-400 line-through' : 'text-emerald-700'}`}>
              {formatPrice(product.price)}
            </span>
            <span className={`text-[10px] sm:text-[11px] px-1.5 sm:px-2 py-0.5 rounded-md font-medium border shrink-0 ${getProductStatusBadgeClass(product.status)}`}>
              {product.status}
            </span>
          </div>
        </div>

        <div className="space-y-2 sm:space-y-2.5 min-w-0">
          {/* Campus & Location */}
          <div className="space-y-1 text-[11px] sm:text-xs text-slate-500">
            <div className="flex items-center gap-1 sm:gap-1.5 font-medium text-emerald-700 bg-emerald-50/70 border border-emerald-200/60 px-1.5 sm:px-2 py-0.5 rounded-md w-fit max-w-full">
              <GraduationCap className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" strokeWidth={1.75} />
              <span className="truncate">{formatCampus(product.campus)}</span>
            </div>
            <div className="flex items-center gap-1 sm:gap-1.5 truncate">
              <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-slate-400" strokeWidth={1.75} />
              <span className="truncate">{product.location}</span>
            </div>
          </div>

          {/* Seller Footer */}
          <div className="pt-2 sm:pt-2.5 border-t border-slate-100 flex items-center justify-between gap-1 sm:gap-2 text-[11px] sm:text-xs">
            <div className="flex items-center gap-1 text-slate-600 font-medium truncate min-w-0">
              <span className="truncate">{product.sellerName}</span>
              {(product as any).isSellerVerified === true && (
                <span title="Sinh viên TNU đã xác thực" className="inline-flex items-center shrink-0">
                  <CheckCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-600" strokeWidth={1.75} />
                </span>
              )}
            </div>
            <span className="text-[10px] sm:text-[11px] text-slate-400 tabular-nums shrink-0">
              {new Date(product.createdAt).toLocaleDateString('vi-VN')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
