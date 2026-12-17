import React from 'react';
import { Menu, Search, ShoppingBag, X } from 'lucide-react';

interface NavbarProps {
  searchTerm: string;
  onSearchChange: (val: string) => void;
  onOpenMobileMenu: () => void;
  onSelectHome: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  searchTerm,
  onSearchChange,
  onOpenMobileMenu,
  onSelectHome,
}) => {
  return (
    <header className="h-16 bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-30">
      <div className="h-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex items-center gap-2.5 sm:gap-4">
        {/* Mobile & Tablet Menu Button + Compact Logo (< lg) */}
        <div className="flex items-center gap-2 lg:hidden shrink-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Mở menu điều hướng"
            className="w-10 h-10 -ml-1 rounded-xl inline-flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" strokeWidth={2} />
          </button>

          <button
            type="button"
            onClick={onSelectHome}
            aria-label="Về trang chủ Chợ Đồ Cũ TNU"
            className="flex items-center gap-2 shrink-0 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center text-white shadow-xs shrink-0">
              <ShoppingBag className="w-4 h-4" strokeWidth={1.85} />
            </div>
            <span className="hidden sm:inline font-bold text-base text-slate-900 tracking-tight whitespace-nowrap">
              Chợ Đồ Cũ TNU
            </span>
          </button>
        </div>

        {/* Spacious Search Bar */}
        <div className="flex-1 min-w-0 max-w-2xl lg:mx-auto">
          <div className="relative">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"
              strokeWidth={1.85}
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Tìm giáo trình, quạt, bàn ghế, Z115, Tân Thịnh..."
              aria-label="Tìm kiếm sản phẩm"
              className="w-full h-10 sm:h-11 pl-10 pr-9 bg-slate-100/85 border border-slate-200/80 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 focus:outline-none transition-all"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.85} />
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
