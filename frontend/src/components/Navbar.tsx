import React from 'react';
import { Sparkles, Heart, User, Search, ShoppingBag, CheckCircle2, ShieldCheck, LogOut, MessageCircle, ClipboardList } from 'lucide-react';

interface NavbarProps {
  searchTerm: string;
  onSearchChange: (val: string) => void;
  favoritesCount: number;
  unreadMessagesCount?: number;
  hiddenListingsCount?: number;
  onOpenAiModal: () => void;
  onOpenLoginModal: () => void;
  onOpenFavoritesModal: () => void;
  onOpenChatModal?: () => void;
  user: any | null;
  onLogout: () => void;
  onOpenMyListingsModal?: () => void;
  onOpenProfile?: () => void;
  isViewingFavorites?: boolean;
  onOpenAdmin?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  searchTerm,
  onSearchChange,
  favoritesCount,
  unreadMessagesCount = 0,
  hiddenListingsCount = 0,
  onOpenAiModal,
  onOpenLoginModal,
  onOpenFavoritesModal,
  onOpenChatModal,
  user,
  onLogout,
  onOpenMyListingsModal,
  onOpenProfile,
  isViewingFavorites,
  onOpenAdmin,
}) => {
  const isAdmin = user?.role === 'admin';

  return (
    <header className="bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-[68px] flex items-center justify-between gap-1.5 sm:gap-3 lg:gap-4">
        {/* Logo & Brand */}
        <div className="flex items-center gap-1.5 sm:gap-3 cursor-pointer shrink-0 min-w-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-emerald-600 rounded-lg sm:rounded-xl flex items-center justify-center text-white shadow-xs shrink-0">
            <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm sm:text-lg text-slate-900 tracking-tight whitespace-nowrap">
                <span className="sm:hidden">Chợ TNU</span>
                <span className="hidden sm:inline">Chợ Đồ Cũ TNU</span>
              </span>
              <span className="hidden lg:inline-flex items-center bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[11px] font-medium px-2 py-0.5 rounded-full">
                Thái Nguyên
              </span>
            </div>
            <p className="text-[11px] text-slate-500 hidden sm:block truncate">
              Sàn giao dịch đồ cũ sinh viên ĐH Thái Nguyên
            </p>
          </div>
        </div>

        {/* Quick Search */}
        <div className="flex-1 max-w-md hidden md:block">
          <div className="relative">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Tìm giáo trình, quạt, bàn ghế, Z115, Tân Thịnh..."
              className="w-full pl-9 pr-4 py-2 bg-slate-100/80 border border-slate-200/70 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 focus:outline-none transition-all"
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {isAdmin ? (
            <button
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1 sm:gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold shadow-xs transition-colors"
              title="Mở Bảng Quản trị hệ thống"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span className="sm:hidden">Quản trị</span>
              <span className="hidden sm:inline">Bảng Quản trị</span>
            </button>
          ) : (
            <>
              {/* Primary CTA (only solid emerald highlight in header) */}
              <button
                onClick={onOpenAiModal}
                className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white p-2 sm:px-3.5 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold shadow-xs transition-colors"
                title="Đăng tin thanh lý bằng AI"
                aria-label="Đăng tin"
              >
                <Sparkles className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span className="hidden sm:inline">Đăng tin</span>
              </button>

              {/* Subtle utility group */}
              <div className="flex items-center gap-0.5 sm:gap-1 pl-1 sm:pl-1.5 border-l border-slate-200/80">
                <button
                  onClick={onOpenChatModal}
                  className="relative inline-flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                  title="Tin nhắn trao đổi"
                  aria-label="Tin nhắn trao đổi"
                >
                  <MessageCircle className="w-[18px] h-[18px]" strokeWidth={1.75} />
                  <span className="hidden xl:inline text-sm font-medium">Tin nhắn</span>
                  {unreadMessagesCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 bg-rose-600 text-white text-[10px] min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center font-semibold tabular-nums ring-2 ring-white">
                      {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
                    </span>
                  )}
                </button>

                <button
                  onClick={onOpenFavoritesModal}
                  className={`relative p-1.5 sm:p-2 rounded-xl transition-colors ${
                    isViewingFavorites
                      ? 'bg-rose-50 text-rose-600'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                  title={isViewingFavorites ? 'Đang xem tin đã lưu' : 'Sản phẩm yêu thích'}
                  aria-label="Sản phẩm yêu thích"
                >
                  <Heart
                    className={`w-[18px] h-[18px] ${isViewingFavorites ? 'fill-current' : ''}`}
                    strokeWidth={1.75}
                  />
                  {favoritesCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 bg-rose-600 text-white text-[10px] min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center font-semibold tabular-nums ring-2 ring-white">
                      {favoritesCount}
                    </span>
                  )}
                </button>
              </div>
            </>
          )}

          {user ? (
            <div className="flex items-center gap-1 sm:gap-1.5 bg-slate-50/90 border border-slate-200/80 pl-1 pr-1 sm:pl-2 sm:pr-1.5 py-0.5 sm:py-1 rounded-xl">
              <button
                onClick={onOpenProfile}
                className="flex items-center gap-1.5 sm:gap-2 text-left group pr-0 sm:pr-1"
                title={isAdmin ? 'Xem hồ sơ Quản trị viên' : 'Xem hồ sơ cá nhân'}
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName || user.email}
                    className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div
                    className={`w-7 h-7 rounded-full font-semibold flex items-center justify-center text-xs shrink-0 border ${
                      isAdmin
                        ? 'bg-amber-50 text-amber-700 border-amber-200/80'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
                    }`}
                  >
                    {(user.fullName || user.email || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <span className="font-semibold text-xs text-slate-800 group-hover:text-emerald-700 transition-colors hidden sm:inline max-w-[110px] truncate">
                  {user.fullName || user.email}
                </span>
              </button>

              {isAdmin ? (
                <span className="bg-amber-50 text-amber-800 border border-amber-200/80 text-[10px] font-semibold px-2 py-0.5 rounded-md shrink-0">
                  QTV
                </span>
              ) : (
                <>
                  {user.isVerified && (
                    <span title="Sinh viên đã xác thực" className="hidden sm:inline-flex items-center shrink-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" strokeWidth={1.75} />
                    </span>
                  )}

                  <button
                    onClick={onOpenMyListingsModal}
                    className="relative inline-flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-white text-[11px] font-medium p-1.5 sm:px-2 sm:py-1 rounded-lg transition-colors whitespace-nowrap"
                    title={
                      hiddenListingsCount > 0
                        ? `Bạn có ${hiddenListingsCount} bài đăng đang bị tạm ẩn`
                        : 'Quản lý tin đăng của tôi'
                    }
                    aria-label="Tin của tôi"
                  >
                    <ClipboardList className="w-4 h-4 sm:hidden" strokeWidth={1.75} />
                    <span className="hidden sm:inline">Tin của tôi</span>
                    {hiddenListingsCount > 0 && (
                      <span className="absolute -top-1 -right-1 sm:-top-1.5 sm:-right-1.5 bg-rose-600 text-white text-[9px] min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center font-semibold tabular-nums ring-2 ring-white">
                        {hiddenListingsCount > 99 ? '99+' : hiddenListingsCount}
                      </span>
                    )}
                  </button>
                </>
              )}

              <button
                onClick={onLogout}
                className="p-1 sm:p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                title="Đăng xuất"
                aria-label="Đăng xuất"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenLoginModal}
              className="inline-flex items-center gap-1.5 border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 hover:text-slate-900 p-2 sm:px-3.5 sm:py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors"
              aria-label="Đăng nhập SV"
            >
              <User className="w-4 h-4 text-slate-500" strokeWidth={1.75} />
              <span className="hidden sm:inline">Đăng nhập SV</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
