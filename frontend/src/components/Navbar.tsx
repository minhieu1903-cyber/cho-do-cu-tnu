import React from 'react';
import { Sparkles, Heart, User, Search, ShoppingBag, CheckCircle2, ShieldAlert, LogOut, MessageCircle } from 'lucide-react';

interface NavbarProps {
  searchTerm: string;
  onSearchChange: (val: string) => void;
  favoritesCount: number;
  unreadMessagesCount?: number;
  onOpenAiModal: () => void;
  onOpenLoginModal: () => void;
  onOpenFavoritesModal: () => void;
  onOpenChatModal?: () => void;
  user: any | null;
  onLogout: () => void;
  onOpenVerifyModal: () => void;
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
  onOpenAiModal,
  onOpenLoginModal,
  onOpenFavoritesModal,
  onOpenChatModal,
  user,
  onLogout,
  onOpenVerifyModal,
  onOpenMyListingsModal,
  onOpenProfile,
  isViewingFavorites,
  onOpenAdmin,
}) => {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        {/* Logo & Brand */}
        <div className="flex items-center gap-3 cursor-pointer">
          <div className="w-12 h-12 bg-emerald-600 rounded-xl flex items-center justify-center text-white shadow-md shadow-emerald-600/20">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-xl text-slate-900 tracking-tight">Chợ Đồ Cũ TNU</span>
              <span className="bg-emerald-100 text-emerald-800 text-xs font-semibold px-2 py-0.5 rounded-full">Thái Nguyên</span>
            </div>
            <p className="text-xs text-slate-500 hidden sm:block">Sàn giao dịch đồ cũ sinh viên Đại học Thái Nguyên</p>
          </div>
        </div>

        {/* Quick Search */}
        <div className="flex-1 max-w-md hidden md:block">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Tìm giáo trình, quạt, bàn ghế, khu trọ Z115, Tân Thịnh..."
              className="w-full pl-10 pr-4 py-2 bg-slate-100 border border-transparent rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:outline-none transition-all"
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 sm:gap-3">
          {user?.role === 'admin' && (
            <button
              onClick={onOpenAdmin}
              className="flex items-center gap-1.5 bg-gradient-to-r from-amber-600 to-red-600 hover:from-amber-700 hover:to-red-700 text-white px-3.5 py-2 rounded-xl text-sm font-medium shadow-sm transition-all hover:shadow"
              title="Bảng điều khiển kiểm duyệt Quản trị viên"
            >
              <ShieldAlert className="w-4 h-4" />
              <span className="hidden sm:inline">Kiểm duyệt</span>
            </button>
          )}

          <button
            onClick={onOpenAiModal}
            className="flex items-center gap-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white px-3.5 py-2 rounded-xl text-sm font-medium shadow-sm transition-all hover:shadow"
          >
            <Sparkles className="w-4 h-4 text-emerald-200 animate-pulse" />
            <span className="hidden sm:inline">Đăng tin AI</span>
          </button>

          <button
            onClick={onOpenChatModal}
            className="relative flex items-center gap-1.5 px-2.5 sm:px-3 py-2.5 rounded-xl text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
            title="Tin nhắn trao đổi"
          >
            <MessageCircle className="w-5 h-5" />
            <span className="hidden lg:inline text-sm font-medium">Tin nhắn</span>
            {unreadMessagesCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[11px] min-w-[20px] h-5 px-1 rounded-full flex items-center justify-center font-bold shadow-sm">
                {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
              </span>
            )}
          </button>

          <button
            onClick={onOpenFavoritesModal}
            className={`relative p-2.5 rounded-xl transition-colors ${
              isViewingFavorites ? 'bg-red-100 text-red-600' : 'text-slate-700 hover:bg-slate-100'
            }`}
            title={isViewingFavorites ? 'Đang xem tin đã lưu' : 'Sản phẩm yêu thích'}
          >
            <Heart className={`w-5 h-5 ${isViewingFavorites ? 'fill-current' : ''}`} />
            {favoritesCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center font-bold shadow-sm">
                {favoritesCount}
              </span>
            )}
          </button>

          {user ? (
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl">
              <div className="flex items-center gap-2">
                <button
                  onClick={onOpenProfile}
                  className="flex items-center gap-2 text-left group"
                  title="Xem hồ sơ cá nhân"
                >
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.fullName || user.email} className="w-7 h-7 rounded-full object-cover border border-emerald-300 shadow-sm" />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-xs shadow-sm">
                      {(user.fullName || user.email || 'U').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span className="font-bold text-xs text-slate-800 group-hover:text-emerald-700 transition-colors hidden sm:inline">
                    {user.fullName || user.email}
                  </span>
                </button>
                <button
                  onClick={onOpenMyListingsModal}
                  className="bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-lg transition-colors"
                >
                  Tin của tôi
                </button>
                {user.isVerified ? (
                  <span title="Sinh viên đã xác thực" className="inline-flex items-center">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  </span>
                ) : (
                  <button
                    onClick={onOpenVerifyModal}
                    className="bg-amber-100 hover:bg-amber-200 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-lg flex items-center gap-1 transition-colors"
                    title="Chưa xác thực thẻ sinh viên. Click để xác thực ngay!"
                  >
                    <ShieldAlert className="w-3 h-3" />
                    <span>Xác thực thẻ SV</span>
                  </button>
                )}
              </div>
              <button
                onClick={onLogout}
                className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                title="Đăng xuất"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenLoginModal}
              className="flex items-center gap-1.5 border border-slate-300 hover:border-emerald-600 text-slate-700 hover:text-emerald-700 px-3.5 py-2 rounded-xl text-sm font-medium transition-all"
            >
              <User className="w-4 h-4" />
              <span className="hidden sm:inline">Đăng nhập SV</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
