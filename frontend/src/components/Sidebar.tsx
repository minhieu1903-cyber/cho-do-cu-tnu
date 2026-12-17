import React, { useEffect } from 'react';
import {
  ShoppingBag,
  Plus,
  Compass,
  MessageCircle,
  Heart,
  ClipboardList,
  ShieldCheck,
  LogOut,
  LogIn,
  CheckCircle2,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';

export type SidebarActiveItem = 'explore' | 'messages' | 'favorites' | 'my-listings' | 'admin';

interface SidebarProps {
  user: any | null;
  activeItem: SidebarActiveItem;
  favoritesCount: number;
  unreadMessagesCount: number;
  hiddenListingsCount: number;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectExplore: () => void;
  onOpenCreateModal: () => void;
  onOpenChatModal: () => void;
  onSelectFavorites: () => void;
  onOpenMyListingsModal: () => void;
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
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
  onSelectExplore,
  onOpenCreateModal,
  onOpenChatModal,
  onSelectFavorites,
  onOpenMyListingsModal,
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
      onClick: onSelectExplore,
      visible: true,
    },
    {
      id: 'messages' as const,
      label: 'Tin nhắn',
      icon: MessageCircle,
      badge: user ? unreadMessagesCount : 0,
      badgeTone: 'danger' as const,
      onClick: onOpenChatModal,
      visible: true,
    },
    {
      id: 'favorites' as const,
      label: 'Tin đã lưu',
      icon: Heart,
      badge: favoritesCount,
      badgeTone: 'emerald' as const,
      onClick: onSelectFavorites,
      visible: true,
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
      id: 'admin' as const,
      label: 'Bảng Quản trị',
      icon: ShieldCheck,
      badge: 0,
      badgeTone: 'neutral' as const,
      onClick: onOpenAdminModal,
      visible: isAdmin,
    },
  ].filter((item) => item.visible);

  const renderBadge = (count: number, tone: 'danger' | 'emerald' | 'neutral', isActive: boolean) => {
    if (count <= 0) return null;
    const toneClass =
      tone === 'danger'
        ? 'bg-red-600 text-white'
        : tone === 'emerald'
          ? isActive
            ? 'bg-emerald-600 text-white'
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

  const renderCollapsedBadge = (count: number, tone: 'danger' | 'emerald' | 'neutral') => {
    if (count <= 0) return null;
    const toneClass = tone === 'danger' ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white';
    return (
      <span
        className={`absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold inline-flex items-center justify-center tabular-nums ring-2 ring-white ${toneClass}`}
      >
        {formatBadgeCount(count)}
      </span>
    );
  };

  const renderSidebarContent = (collapsed: boolean, isDrawer: boolean) => (
    <div className="flex flex-col h-full p-3">
      {/* Sidebar Header / Brand */}
      <div
        className={`flex items-center ${
          collapsed ? 'justify-center' : 'justify-between gap-2 px-1'
        } pb-3 mb-2`}
      >
        <button
          type="button"
          onClick={() => handleAction(onSelectExplore, isDrawer)}
          title="Chợ Đồ Cũ TNU - ĐH Thái Nguyên"
          className={`flex items-center gap-2.5 min-w-0 text-left rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white shadow-xs shrink-0">
            <ShoppingBag className="w-5 h-5" strokeWidth={1.85} />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-bold text-[15px] text-slate-900 tracking-tight leading-tight truncate">
                Chợ Đồ Cũ TNU
              </div>
              <div className="text-xs text-slate-500 leading-tight truncate mt-0.5">
                ĐH Thái Nguyên
              </div>
            </div>
          )}
        </button>

        {isDrawer ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Đóng menu điều hướng"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-5 h-5" strokeWidth={1.85} />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Thu gọn thanh bên"
              aria-label="Thu gọn thanh bên"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
            >
              <PanelLeftClose className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </button>
          )
        )}
      </div>

      {/* Expand button when collapsed on desktop */}
      {!isDrawer && collapsed && (
        <div className="flex justify-center mb-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Mở rộng thanh bên"
            aria-label="Mở rộng thanh bên"
            className="w-10 h-9 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors inline-flex items-center justify-center"
          >
            <PanelLeftOpen className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {/* Primary CTA: + Đăng tin mới (hidden for Admin per RBAC) */}
      {!isAdmin && (
        <div className="mb-4">
          <button
            type="button"
            onClick={() => handleAction(onOpenCreateModal, isDrawer)}
            title="Đăng tin mới"
            aria-label="Đăng tin mới"
            className={`bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-semibold rounded-xl shadow-sm transition-all inline-flex items-center justify-center gap-2 ${
              collapsed ? 'w-12 h-11 mx-auto flex' : 'w-full py-2.5 px-4 text-sm'
            }`}
          >
            <Plus className="w-[18px] h-[18px] shrink-0" strokeWidth={2.25} />
            {!collapsed && <span>Đăng tin mới</span>}
          </button>
        </div>
      )}

      {/* Main Navigation */}
      <nav aria-label="Điều hướng chính" className="flex-1 overflow-y-auto scrollbar-thin space-y-1.5 py-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeItem === item.id;
          const tooltip = `${item.label}${item.tooltipSuffix || ''}${
            item.badge > 0 && !item.tooltipSuffix ? ` (${item.badge})` : ''
          }`;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleAction(item.onClick, isDrawer)}
              title={collapsed || item.tooltipSuffix ? tooltip : undefined}
              aria-current={isActive ? 'page' : undefined}
              className={`relative w-full min-h-[44px] rounded-xl transition-colors flex items-center text-sm ${
                collapsed ? 'justify-center px-0' : 'gap-3 px-3.5'
              } ${
                isActive
                  ? 'bg-emerald-50 text-emerald-700 font-semibold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
              }`}
            >
              <Icon
                className={`w-5 h-5 shrink-0 ${
                  isActive ? 'text-emerald-600' : 'text-slate-500'
                } ${item.id === 'favorites' && isActive ? 'fill-emerald-600/20' : ''}`}
                strokeWidth={isActive ? 2 : 1.75}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
              {!collapsed
                ? renderBadge(item.badge, item.badgeTone, isActive)
                : renderCollapsedBadge(item.badge, item.badgeTone)}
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
              title={
                collapsed
                  ? `${user.fullName || user.email} — Xem hồ sơ cá nhân`
                  : isAdmin
                    ? 'Xem hồ sơ Quản trị viên'
                    : 'Xem hồ sơ cá nhân'
              }
              className={`w-full rounded-xl hover:bg-slate-100 transition-colors flex items-center text-left group ${
                collapsed ? 'justify-center p-2' : 'gap-3 p-2.5'
              }`}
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
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {(user.fullName || user.email || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                {collapsed && !isAdmin && user.isVerified && (
                  <span className="absolute -bottom-0.5 -right-0.5 bg-white rounded-full p-[1px]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" strokeWidth={2.25} />
                  </span>
                )}
              </div>

              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-sm font-semibold text-slate-900 group-hover:text-emerald-700 transition-colors truncate">
                      {user.fullName || user.email}
                    </span>
                    {!isAdmin && user.isVerified && (
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0"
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
                      <span className="text-xs text-emerald-700 font-medium truncate">
                        SV đã xác thực
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500 truncate">
                        Xem hồ sơ cá nhân
                      </span>
                    )}
                  </div>
                </div>
              )}
            </button>

            {/* Clearly separated Logout button */}
            <button
              type="button"
              onClick={() => handleAction(onRequestLogout, isDrawer)}
              title={collapsed ? 'Đăng xuất' : undefined}
              aria-label="Đăng xuất"
              className={`mt-2 w-full min-h-[44px] rounded-xl text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-600 transition-colors flex items-center ${
                collapsed ? 'justify-center px-0' : 'gap-3 px-3.5'
              }`}
            >
              <LogOut className="w-5 h-5 shrink-0" strokeWidth={1.75} />
              {!collapsed && <span>Đăng xuất</span>}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => handleAction(onOpenLoginModal, isDrawer)}
            title={collapsed ? 'Đăng nhập / Đăng ký' : undefined}
            aria-label="Đăng nhập / Đăng ký"
            className={`w-full min-h-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 hover:text-slate-900 text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 ${
              collapsed ? 'px-0' : 'px-4'
            }`}
          >
            <LogIn className="w-[18px] h-[18px] text-slate-500 shrink-0" strokeWidth={1.85} />
            {!collapsed && <span>Đăng nhập / Đăng ký</span>}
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
        className={`hidden lg:flex lg:flex-col h-screen sticky top-0 bg-white border-r border-slate-200 shrink-0 z-30 transition-[width] duration-200 ease-out ${
          isCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        {renderSidebarContent(isCollapsed, false)}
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
          {renderSidebarContent(false, true)}
        </aside>
      </div>
    </>
  );
};
