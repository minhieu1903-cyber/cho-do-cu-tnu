import React, { useState, useRef, useEffect } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  IdCard,
  Menu,
  Search,
  ShoppingBag,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import type { Product } from '../types';

interface NavbarProps {
  searchTerm: string;
  onSearchChange: (val: string) => void;
  onOpenMobileMenu: () => void;
  onSelectHome: () => void;
  hiddenListingsCount: number;
  flaggedListings?: Product[];
  appealResolvedListings?: Product[];
  verificationRejected?: { note?: string | null } | null;
  hasMobileAlertDot: boolean;
  onOpenMyListings: () => void;
  onOpenProfile?: () => void;
  onOpenAiChat: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  searchTerm,
  onSearchChange,
  onOpenMobileMenu,
  onSelectHome,
  hiddenListingsCount,
  flaggedListings = [],
  appealResolvedListings = [],
  verificationRejected = null,
  hasMobileAlertDot,
  onOpenMyListings,
  onOpenProfile,
  onOpenAiChat,
}) => {
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);

  const hasHiddenWarning = hiddenListingsCount > 0;
  const totalNotificationsCount =
    hiddenListingsCount +
    flaggedListings.length +
    appealResolvedListings.length +
    (verificationRejected ? 1 : 0);
  const hasAnyNotification = totalNotificationsCount > 0;
  const formattedBadge =
    totalNotificationsCount > 99 ? '99+' : String(totalNotificationsCount);

  useEffect(() => {
    if (!isNotifOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(event.target as Node)
      ) {
        setIsNotifOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsNotifOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isNotifOpen]);

  const handleViewAndAppeal = () => {
    setIsNotifOpen(false);
    onOpenMyListings();
  };

  return (
    <header className="h-16 bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-30">
      <div className="h-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2.5 sm:gap-4">
        {/* Left: Mobile & Tablet Menu Button + Compact Logo (< lg) */}
        <div className="flex items-center gap-2 lg:hidden shrink-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Mở menu điều hướng"
            className="relative w-10 h-10 -ml-1 rounded-xl inline-flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" strokeWidth={2} />
            {hasMobileAlertDot && (
              <span
                aria-hidden="true"
                className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white"
              />
            )}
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

        {/* Search Bar: Centered on mobile/tablet, flush-left with content on desktop */}
        <div className="flex-1 min-w-0 max-w-2xl lg:w-full lg:max-w-xl">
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

        {/* Right: Notification Bell & Desktop Quick AI Button */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div ref={notifContainerRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setIsNotifOpen((prev) => !prev)}
            aria-label={
              hasAnyNotification
                ? `Thông báo (${totalNotificationsCount} thông báo cần xem)`
                : 'Mở trung tâm thông báo'
            }
            aria-expanded={isNotifOpen}
            aria-haspopup="dialog"
            className={`relative w-10 h-10 rounded-xl inline-flex items-center justify-center transition-colors ${
              isNotifOpen
                ? 'bg-slate-100 text-slate-900'
                : hasAnyNotification
                  ? 'text-slate-700 hover:bg-rose-50 hover:text-rose-700'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Bell className="w-5 h-5" strokeWidth={1.85} />
            {hasAnyNotification && (
              <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center">
                <span
                  aria-hidden="true"
                  className={`absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping ${
                    hasHiddenWarning || verificationRejected ? 'bg-rose-400' : 'bg-amber-400'
                  }`}
                />
                <span
                  className={`relative min-w-[19px] h-[19px] px-1 rounded-full text-white text-[10px] font-bold leading-none inline-flex items-center justify-center tabular-nums ring-2 ring-white shadow-xs ${
                    hasHiddenWarning || verificationRejected ? 'bg-rose-500' : 'bg-amber-500'
                  }`}
                >
                  {formattedBadge}
                </span>
              </span>
            )}
          </button>

          {isNotifOpen && (
            <div
              role="dialog"
              aria-label="Trung tâm thông báo"
              className="fixed left-3 right-3 top-[72px] w-[calc(100vw-24px)] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-2xl shadow-slate-900/10 z-50 overflow-hidden"
            >
              {/* Popover Header */}
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-slate-900">Thông báo</h2>
                  {hasAnyNotification && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-semibold inline-flex items-center justify-center tabular-nums">
                      {formattedBadge}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsNotifOpen(false)}
                  aria-label="Đóng hộp thông báo"
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  <X className="w-4 h-4" strokeWidth={1.85} />
                </button>
              </div>

              {/* Popover Body */}
              <div className="p-3.5 max-h-[70vh] overflow-y-auto scrollbar-thin space-y-3">
                {hasAnyNotification ? (
                  <>
                    {/* Student Card Verification Rejected */}
                    {verificationRejected && (
                      <div className="rounded-xl bg-rose-50/80 border border-rose-200/80 p-3 space-y-2.5">
                        <div className="flex items-start gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 mt-0.5">
                            <IdCard className="w-4 h-4" strokeWidth={2} />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-xs font-semibold text-rose-900">
                              Hồ sơ xác thực thẻ SV bị từ chối
                            </p>
                            <p className="text-xs text-rose-800/90 leading-relaxed">
                              {verificationRejected.note
                                ? `Lý do: ${verificationRejected.note}`
                                : 'Ảnh thẻ sinh viên chưa đạt yêu cầu. Vui lòng cập nhật lại ảnh rõ nét.'}
                            </p>
                          </div>
                        </div>
                        {onOpenProfile && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsNotifOpen(false);
                              onOpenProfile();
                            }}
                            className="w-full py-2 px-3 rounded-xl bg-white hover:bg-rose-100/70 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors"
                          >
                            Mở hồ sơ &amp; Nộp lại thẻ SV
                          </button>
                        )}
                      </div>
                    )}

                    {/* Hidden Listings Warning */}
                    {hasHiddenWarning && (
                      <div className="rounded-xl bg-rose-50/80 border border-rose-200/80 p-3 space-y-2.5">
                        <div className="flex items-start gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 mt-0.5">
                            <AlertTriangle className="w-4 h-4" strokeWidth={2} />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-xs font-semibold text-rose-900">
                              Cảnh báo kiểm duyệt tin đăng
                            </p>
                            <p className="text-xs text-rose-800/90 leading-relaxed">
                              Bạn có{' '}
                              <strong className="font-bold tabular-nums">{hiddenListingsCount}</strong>{' '}
                              bài đăng đang bị tạm ẩn do vi phạm quy chế. Vui lòng gửi kháng cáo với Quản
                              trị viên trước khi bài bị xóa vĩnh viễn.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleViewAndAppeal}
                          className="w-full py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white text-xs font-semibold shadow-xs transition-all"
                        >
                          Xem &amp; Kháng cáo ngay
                        </button>
                      </div>
                    )}

                    {/* Flagged Listings */}
                    {flaggedListings.map((item) => (
                      <button
                        key={`flagged-${item.id}`}
                        type="button"
                        onClick={handleViewAndAppeal}
                        className="w-full text-left rounded-xl bg-amber-50/80 hover:bg-amber-50 border border-amber-200/80 p-3 flex items-start gap-2.5 transition-colors"
                      >
                        <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                          <Clock className="w-4 h-4" strokeWidth={2} />
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-xs font-semibold text-amber-900 line-clamp-1">
                            {item.title}
                          </p>
                          <p className="text-[11px] font-medium text-amber-800">
                            Đang chờ QTV duyệt (AI gắn cờ)
                          </p>
                          {item.moderationReason && (
                            <p className="text-[11px] text-amber-700/90 line-clamp-2">
                              {item.moderationReason}
                            </p>
                          )}
                        </div>
                      </button>
                    ))}

                    {/* Resolved Appeals */}
                    {appealResolvedListings.map((item) => {
                      const isApproved = item.appealStatus === 'approved';
                      return (
                        <button
                          key={`appeal-${item.id}`}
                          type="button"
                          onClick={handleViewAndAppeal}
                          className={`w-full text-left rounded-xl border p-3 flex items-start gap-2.5 transition-colors ${
                            isApproved
                              ? 'bg-emerald-50/75 hover:bg-emerald-50 border-emerald-200/80'
                              : 'bg-slate-50 hover:bg-slate-100/80 border-slate-200'
                          }`}
                        >
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                              isApproved
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-rose-100 text-rose-600'
                            }`}
                          >
                            {isApproved ? (
                              <CheckCircle2 className="w-4 h-4" strokeWidth={2} />
                            ) : (
                              <XCircle className="w-4 h-4" strokeWidth={2} />
                            )}
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p
                              className={`text-xs font-semibold ${
                                isApproved ? 'text-emerald-900' : 'text-slate-900'
                              }`}
                            >
                              {isApproved ? 'Kháng cáo đã được duyệt' : 'Kháng cáo bị từ chối'}
                            </p>
                            <p className="text-[11px] text-slate-700 line-clamp-1 font-medium">
                              {item.title}
                            </p>
                            {item.appealNote && (
                              <p className="text-[11px] text-slate-600 line-clamp-2">
                                Phản hồi QTV: {item.appealNote}
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </>
                ) : (
                  <div className="py-7 px-3 text-center space-y-2.5">
                    <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
                      <Bell className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <p className="text-sm font-medium text-slate-700">
                      Chưa có thông báo mới
                    </p>
                    <p className="text-xs text-slate-500">
                      Các cảnh báo kiểm duyệt hoặc cập nhật quan trọng sẽ hiển thị tại đây.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
          </div>

          <button
            type="button"
            onClick={onOpenAiChat}
            className="hidden lg:inline-flex items-center gap-2 h-10 px-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:border-emerald-300 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" strokeWidth={2} />
            <span>Hỏi Trợ lý AI</span>
          </button>
        </div>
      </div>
    </header>
  );
};
