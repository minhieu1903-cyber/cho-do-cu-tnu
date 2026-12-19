import React, { useEffect } from 'react';
import {
  ShoppingBag,
  Plus,
  Compass,
  MessageCircle,
  Heart,
  ClipboardList,
  Sparkles,
  ShieldCheck,
  LogOut,
  LogIn,
  CheckCircle2,
  X,
} from 'lucide-react';

export type SidebarActiveItem =
  | 'explore'
  | 'messages'
  | 'favorites'
  | 'my-listings'
  | 'ai-chat'
  | 'admin';

interface SidebarProps {
  user: any | null;
  activeItem: SidebarActiveItem;
  favoritesCount: number;
  unreadMessagesCount: number;
  hiddenListingsCount: number;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectExplore: () => void;
  onOpenCreateModal: () => void;
  onOpenChatModal: () => void;
  onSelectFavorites: () => void;
  onOpenMyListingsModal: () => void;
  onOpenAiChat: () => void;
  onOpenAdminModal: () => void;
  onOpenProfileModal: () => void;
  onOpenLoginModal: () => void;
  onRequestLogout: () => void;
}

function formatBadgeCount(count: number): string {
  return count > 99 ? '99+' : String(count);
}

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  activeItem,
  favoritesCount,
  unreadMessagesCount,
  hiddenListingsCount,
  isMobileOpen,
  onCloseMobile,
  onSelectExplore,
  onOpenCreateModal,
  onOpenChatModal,
  onSelectFavorites,
  onOpenMyListingsModal,
  onOpenAiChat,
  onOpenAdminModal,
  onOpenProfileModal,
  onOpenLoginModal,
  onRequestLogout,
}) => {
  const isAdmin = user?.role === 'admin';

  // Lock body scroll & close on Escape when mobile drawer is open
  useEffect(() => {
    if (!isMobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileOpen, onCloseMobile]);

  const handleAction = (fn: () => void, closeDrawer: boolean) => {
    if (closeDrawer) onCloseMobile();
    fn();
  };

  const navItems = [
    {
      id: 'explore' as const,
      label: 'Khám phá',
      icon: Compass,
      badge: 0,
      badgeTone: 'neutral' as const,
      tooltipSuffix: '',
      onClick: onSelectExplore,
      visible: true,
    },
    {
      id: 'messages' as const,
      label: 'Tin nhắn',
      icon: MessageCircle,
      badge: user ? unreadMessagesCount : 0,
      badgeTone: 'danger' as const,
      tooltipSuffix: '',
      onClick: onOpenChatModal,
      visible: !isAdmin,
    },
    {
      id: 'favorites' as const,
      label: 'Tin đã lưu',
      icon: Heart,
      badge: favoritesCount,
      badgeTone: 'brand' as const,
      tooltipSuffix: '',
      onClick: onSelectFavorites,
      visible: !isAdmin,
    },
    {
      id: 'my-listings' as const,
      label: 'Tin của tôi',
      icon: ClipboardList,
      badge: user ? hiddenListingsCount : 0,
      badgeTone: 'danger' as const,
      tooltipSuffix:
        user && hiddenListingsCount > 0
          ? ` (${hiddenListingsCount} tin đang bị tạm ẩn)`
          : '',
      onClick: onOpenMyListingsModal,
      visible: Boolean(user && !isAdmin),
    },
    {
      id: 'ai-chat' as const,
      label: 'Trợ lý AI',
      icon: Sparkles,
      badge: 0,
      badgeTone: 'neutral' as const,
      tooltipSuffix: '',
      onClick: onOpenAiChat,
      visible: true,
    },
    {
      id: 'admin' as const,
      label: 'Bảng Quản trị',
      icon: ShieldCheck,
      badge: 0,
      badgeTone: 'neutral' as const,
      tooltipSuffix: '',
      onClick: onOpenAdminModal,
      visible: isAdmin,
    },
  ].filter((item) => item.visible);

  const renderBadge = (
    count: number,
    tone: 'danger' | 'brand' | 'neutral',
    isActive: boolean,
  ) => {
    if (count <= 0) return null;
    const toneClass =
      tone === 'danger'
        ? 'bg-red-600 text-white'
        : tone === 'brand'
          ? isActive
            ? 'bg-[#E14E71] text-white'
            : 'bg-slate-100 text-slate-700'
          : 'bg-slate-100 text-slate-700';

    return (
      <span
        className={`ml-auto min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-semibold inline-flex items-center justify-center tabular-nums shrink-0 ${toneClass}`}
      >
        {formatBadgeCount(count)}
      </span>
    );
  };

  const renderSidebarContent = (isDrawer: boolean) => (
    <div className="flex flex-col h-full p-3.5">
      {/* Sidebar Header / Brand */}
      <div className="flex items-center justify-between gap-2 px-1 pb-4">
        <button
          type="button"
          onClick={() => handleAction(onSelectExplore, isDrawer)}
          title="Chợ Đồ Cũ TNU - ĐH Thái Nguyên"
          className="flex items-center gap-2.5 min-w-0 text-left rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E14E71]"
        >
          <div className="w-10 h-10 bg-gradient-to-br from-[#E14E71] to-[#EC4C82] rounded-xl flex items-center justify-center text-white shadow-xs shrink-0">
            <ShoppingBag className="w-5 h-5" strokeWidth={1.85} />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-[15px] text-slate-900 tracking-tight leading-tight truncate">
              Chợ Đồ Cũ TNU
            </div>
            <div className="text-xs text-slate-500 leading-tight truncate mt-0.5">
              ĐH Thái Nguyên
            </div>
          </div>
        </button>

        {isDrawer && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Đóng menu điều hướng"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-5 h-5" strokeWidth={1.85} />
          </button>
        )}
      </div>

      {/* Primary CTA: + Đăng tin mới (hidden for Admin per RBAC) */}
      {!isAdmin && (
        <div className="mb-4">
          <button
            type="button"
            onClick={() => handleAction(onOpenCreateModal, isDrawer)}
            className="w-full py-2.5 px-4 bg-gradient-to-r from-[#E14E71] to-[#EC4C82] hover:from-[#D13B60] hover:to-[#DC3A70] active:scale-[0.99] text-white text-sm font-semibold rounded-xl shadow-sm transition-all inline-flex items-center justify-center gap-2"
          >
            <Plus className="w-[18px] h-[18px] shrink-0" strokeWidth={2.25} />
            <span>Đăng tin mới</span>
          </button>
        </div>
      )}

      {/* Main Navigation */}
      <nav
        aria-label="Điều hướng chính"
        className="flex-1 overflow-y-auto scrollbar-thin space-y-1.5 py-0.5"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeItem === item.id;
          const tooltip = item.tooltipSuffix
            ? `${item.label}${item.tooltipSuffix}`
            : undefined;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleAction(item.onClick, isDrawer)}
              title={tooltip}
              aria-current={isActive ? 'page' : undefined}
              className={`relative w-full min-h-[44px] rounded-xl transition-colors flex items-center gap-3 px-3.5 text-sm ${
                isActive
                  ? 'bg-[#FFF1F2] text-[#D13B60] border border-pink-200 font-semibold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium border border-transparent'
              }`}
            >
              <Icon
                className={`w-5 h-5 shrink-0 ${
                  isActive ? 'text-[#E14E71]' : 'text-slate-500'
                } ${item.id === 'favorites' && isActive ? 'fill-[#E14E71]/20' : ''}`}
                strokeWidth={isActive ? 2 : 1.75}
              />
              <span className="truncate">{item.label}</span>
              {renderBadge(item.badge, item.badgeTone, isActive)}
            </button>
          );
        })}
      </nav>

      {/* Sidebar Footer */}
      <div className="mt-auto pt-3 border-t border-slate-200">
        {user ? (
          <div>
            {/* Profile button */}
            <button
              type="button"
              onClick={() => handleAction(onOpenProfileModal, isDrawer)}
              title={isAdmin ? 'Xem hồ sơ Quản trị viên' : 'Xem hồ sơ cá nhân'}
              className="w-full rounded-xl hover:bg-slate-100 transition-colors flex items-center gap-3 p-2.5 text-left group"
            >
              <div className="relative shrink-0">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName || user.email}
                    className="w-10 h-10 rounded-full object-cover border border-slate-200"
                  />
                ) : (
                  <div
                    className={`w-10 h-10 rounded-full font-semibold flex items-center justify-center text-sm border ${
                      isAdmin
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-[#FFF1F2] text-[#D13B60] border-pink-200'
                    }`}
                  >
                    {(user.fullName || user.email || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm font-semibold text-slate-900 group-hover:text-[#D13B60] transition-colors truncate">
                    {user.fullName || user.email}
                  </span>
                  {!isAdmin && user.isVerified && (
                    <CheckCircle2
                      className="w-4 h-4 text-sky-500 shrink-0"
                      strokeWidth={2}
                      aria-label="Sinh viên đã xác thực"
                    />
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  {isAdmin ? (
                    <span className="inline-flex items-center bg-amber-50 text-amber-800 border border-amber-200/80 text-[11px] font-semibold px-2 py-0.5 rounded-md leading-none">
                      Quản trị viên
                    </span>
                  ) : user.isVerified ? (
                    <span className="text-xs text-sky-700 font-medium truncate">
                      SV đã xác thực
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500 truncate">
                      Xem hồ sơ cá nhân
                    </span>
                  )}
                </div>
              </div>
            </button>

            {/* Clearly separated Logout button */}
            <button
              type="button"
              onClick={() => handleAction(onRequestLogout, isDrawer)}
              aria-label="Đăng xuất"
              className="mt-2 w-full min-h-[44px] rounded-xl text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-600 transition-colors flex items-center gap-3 px-3.5"
            >
              <LogOut className="w-5 h-5 shrink-0" strokeWidth={1.75} />
              <span>Đăng xuất</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => handleAction(onOpenLoginModal, isDrawer)}
            aria-label="Đăng nhập / Đăng ký"
            className="w-full min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 hover:text-slate-900 text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2"
          >
            <LogIn className="w-[18px] h-[18px] text-slate-500 shrink-0" strokeWidth={1.85} />
            <span>Đăng nhập / Đăng ký</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar (lg+) */}
      <aside
        aria-label="Thanh điều hướng bên trái"
        className="hidden lg:flex lg:flex-col w-60 h-screen sticky top-0 bg-white border-r border-slate-200 shrink-0 z-30"
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile & Tablet Slide-over Drawer (< lg) */}
      <div
        className={`fixed inset-0 z-40 lg:hidden transition-opacity duration-200 ${
          isMobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!isMobileOpen}
      >
        {/* Backdrop */}
        <div
          onClick={onCloseMobile}
          className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        />

        {/* Drawer Panel */}
        <aside
          role="dialog"
          aria-modal={isMobileOpen}
          aria-label="Menu điều hướng"
          className={`relative w-72 max-w-[85vw] h-full bg-white border-r border-slate-200 shadow-2xl flex flex-col transition-transform duration-200 ease-out ${
            isMobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {renderSidebarContent(true)}
        </aside>
      </div>
    </>
  );
};
