import React, { useState, useEffect } from 'react';
import { API_URL } from '../config.js';
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  BarChart3,
  Bot,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  FolderKanban,
  IdCard,
  Inbox,
  Loader2,
  Lock,
  MessageSquare,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { AdminVerificationsTab } from './admin/AdminVerificationsTab';
import { AdminMetaTab } from './admin/AdminMetaTab';
import { AdminStatsTab } from './admin/AdminStatsTab';
import { ConfirmActionModal, type ConfirmTone } from './ConfirmActionModal';

interface AdminModerationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onActionSuccess: () => void;
  onMetaChange?: () => void;
}

export const AdminModerationModal: React.FC<AdminModerationModalProps> = ({
  isOpen,
  onClose,
  onActionSuccess,
  onMetaChange,
}) => {
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<
    'all_products' | 'flagged' | 'reports' | 'appeals_hidden' | 'users' | 'verifications' | 'meta' | 'stats'
  >('flagged');
  const [tabRefreshKey, setTabRefreshKey] = useState(0);
  const [pendingVerificationsCount, setPendingVerificationsCount] = useState<number | null>(null);
  const [allProducts, setAllProducts] = useState<any[]>([]);
  const [allProductsLoaded, setAllProductsLoaded] = useState(false);
  const [loadingAllProducts, setLoadingAllProducts] = useState(false);
  const [allProductsSearch, setAllProductsSearch] = useState('');
  const [allProductsStatus, setAllProductsStatus] = useState<
    'all' | 'approved' | 'flagged' | 'hidden' | 'sold'
  >('all');

  const [flaggedProducts, setFlaggedProducts] = useState<any[]>([]);
  const [hiddenProducts, setHiddenProducts] = useState<any[]>([]);
  const [appealedProducts, setAppealedProducts] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [reportStatusFilter, setReportStatusFilter] = useState<
    'all' | 'pending' | 'resolved' | 'dismissed'
  >('all');
  const [reportSearch, setReportSearch] = useState('');

  const [users, setUsers] = useState<any[]>([]);
  const [userStatusFilter, setUserStatusFilter] = useState<
    'all' | 'active' | 'banned' | 'verified'
  >('all');
  const [userSearch, setUserSearch] = useState('');

  const [stats, setStats] = useState({
    totalApproved: 0,
    totalFlagged: 0,
    totalHidden: 0,
    pendingReports: 0,
    pendingAppeals: 0,
  });
  const [error, setError] = useState<string | null>(null);

  // Processing & confirm modal state
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: React.ReactNode;
    confirmLabel: string;
    tone: ConfirmTone;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Preview modal state
  const [previewProductId, setPreviewProductId] = useState<string | null>(null);
  const [previewProduct, setPreviewProduct] = useState<any | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Appeal notes state
  const [appealNotes, setAppealNotes] = useState<{ [id: string]: string }>({});

  // Ban modal state
  const [banModalUser, setBanModalUser] = useState<any | null>(null);
  const [banReasonInput, setBanReasonInput] = useState('');

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setError(null);
      const token =
        localStorage.getItem('tnu_access_token') ||
        localStorage.getItem('access_token');
      const res = await fetch(`${API_URL}/api/products/admin/moderation`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        throw new Error(
          'Không thể tải dữ liệu kiểm duyệt (Yêu cầu quyền Quản trị viên)'
        );
      }
      const data = await res.json();
      setFlaggedProducts(data.flaggedProducts || []);
      setHiddenProducts(data.hiddenProducts || []);
      setAppealedProducts(data.appealedProducts || []);
      setReports(data.reports || []);
      setStats(
        data.stats || {
          totalApproved: 0,
          totalFlagged: 0,
          totalHidden: 0,
          pendingReports: 0,
          pendingAppeals: 0,
        }
      );
    } catch (err: any) {
      setError(err.message || 'Lỗi kết nối');
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError(null);
      const token =
        localStorage.getItem('tnu_access_token') ||
        localStorage.getItem('access_token');
      const res = await fetch(`${API_URL}/api/auth/admin/users`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        throw new Error('Không thể tải danh sách tài khoản');
      }
      const data = await res.json();
      setUsers(data || []);
    } catch (err: any) {
      setError(err.message || 'Lỗi kết nối');
    } finally {
      setLoading(false);
    }
  };

  const fetchAllProducts = async () => {
    try {
      setLoadingAllProducts(true);
      setError(null);
      const token =
        localStorage.getItem('tnu_access_token') ||
        localStorage.getItem('access_token');
      const res = await fetch(`${API_URL}/api/products/admin/all`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        throw new Error('Không thể tải danh sách tất cả tin đăng');
      }
      const data = await res.json();
      setAllProducts(Array.isArray(data) ? data : []);
      setAllProductsLoaded(true);
    } catch (err: any) {
      setError(err.message || 'Lỗi kết nối');
    } finally {
      setLoadingAllProducts(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchDashboard();
      if (activeTab === 'users') {
        fetchUsers();
      } else if (activeTab === 'all_products') {
        fetchAllProducts();
      }
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && activeTab === 'users') {
      fetchUsers();
    } else if (isOpen && activeTab === 'all_products') {
      fetchAllProducts();
    }
  }, [activeTab, isOpen]);

  const handlePreviewProduct = async (productId: string) => {
    try {
      setLoadingPreview(true);
      setPreviewProductId(productId);
      const token =
        localStorage.getItem('tnu_access_token') ||
        localStorage.getItem('access_token');
      const res = await fetch(
        `${API_URL}/api/products/admin/products/${productId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (!res.ok) throw new Error('Không thể tải thông tin chi tiết bài viết');
      const data = await res.json();
      setPreviewProduct(data);
    } catch (err: any) {
      alert(err.message || 'Lỗi khi xem trước bài viết');
      setPreviewProductId(null);
    } finally {
      setLoadingPreview(false);
    }
  };

  const refreshProductViews = async () => {
    await fetchDashboard();
    if (allProductsLoaded || activeTab === 'all_products') {
      await fetchAllProducts();
    }
    onActionSuccess();
  };

  const handleModerateProduct = async (
    id: string,
    status: 'approved' | 'hidden',
    reason?: string
  ) => {
    if (processingId) return;
    try {
      setProcessingId(id);
      const token =
        localStorage.getItem('tnu_access_token') ||
        localStorage.getItem('access_token');
      const res = await fetch(`${API_URL}/api/products/admin/${id}/moderate`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status, reason }),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || 'Thao tác thất bại');
      }
      setConfirmState(null);
      await refreshProductViews();
    } catch (err: any) {
      alert(err.message || 'Có lỗi xảy ra');
    } finally {
      setProcessingId(null);
    }
  };

  const handleAdminDeleteProduct = async (id: string) => {
    if (processingId) return;
    try {
      setProcessingId(id);
      const token =
        localStorage.getItem('tnu_access_token') ||
        localStorage.getItem('access_token');
      const res = await fetch(`${API_URL}/api/products/admin/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || 'Xóa tin đăng thất bại');
      }
      setConfirmState(null);
      await refreshProductViews();
    } catch (err: any) {
      alert(err.message || 'Có lỗi xảy ra');
    } finally {
      setProcessingId(null);
    }
  };

  const handleResolveAppeal = async (
    id: string,
    action: 'approve' | 'reject'
  ) => {
    if (processingId) return;
    try {
      setProcessingId(id);
      const token =
        localStorage.getItem('tnu_access_token') ||
        localStorage.getItem('access_token');
      const note = appealNotes[id] || '';
      const res = await fetch(`${API_URL}/api/products/admin/${id}/appeal`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action, note }),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || 'Thao tác xử lý kháng cáo thất bại');
      }
      setConfirmState(null);
      await refreshProductViews();
    } catch (err: any) {
      alert(err.message || 'Có lỗi xảy ra');
    } finally {
      setProcessingId(null);
    }
  };

  const handleResolveReport = async (
    reportId: string,
    action: 'hide_product' | 'dismiss' | 'reopen'
  ) => {
    if (processingId) return;
    try {
      setProcessingId(reportId);
      const token =
        localStorage.getItem('tnu_access_token') ||
        localStorage.getItem('access_token');
      const res = await fetch(
        `${API_URL}/api/products/admin/reports/${reportId}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ action }),
        }
      );
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || 'Thao tác thất bại');
      }
      setConfirmState(null);
      await refreshProductViews();
    } catch (err: any) {
      alert(err.message || 'Có lỗi xảy ra');
    } finally {
      setProcessingId(null);
    }
  };

  const handleToggleUserBan = async (user: any) => {
    if (processingId) return;
    const isBannedTarget = !user.isBanned;
    let reason = user.banReason || '';
    if (isBannedTarget) {
      if (!banReasonInput.trim()) {
        alert('Vui lòng nhập lý do khóa tài khoản!');
        return;
      }
      reason = banReasonInput.trim();
    } else {
      reason = '';
    }

    try {
      setProcessingId(user.id);
      const token =
        localStorage.getItem('tnu_access_token') ||
        localStorage.getItem('access_token');
      const res = await fetch(
        `${API_URL}/api/auth/admin/users/${user.id}/ban`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            isBanned: isBannedTarget,
            banReason: reason,
          }),
        }
      );
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(
          errJson.message || 'Thao tác khóa/mở khóa tài khoản thất bại'
        );
      }
      setBanModalUser(null);
      setBanReasonInput('');
      setConfirmState(null);
      await fetchUsers();
      onActionSuccess();
    } catch (err: any) {
      alert(err.message || 'Có lỗi xảy ra');
    } finally {
      setProcessingId(null);
    }
  };

  if (!isOpen) return null;

  const pendingReportsCount = reports.filter((r) => r.status === 'pending').length;
  const isAnyBusy = processingId !== null;
  const totalAllProductsCount = allProductsLoaded
    ? allProducts.length
    : stats.totalApproved + stats.totalFlagged + stats.totalHidden;

  const filteredAllProducts = allProducts.filter((p) => {
    if (allProductsStatus === 'approved' && (p.moderationStatus !== 'approved' || p.status === 'Đã bán')) return false;
    if (allProductsStatus === 'flagged' && p.moderationStatus !== 'flagged') return false;
    if (allProductsStatus === 'hidden' && p.moderationStatus !== 'hidden') return false;
    if (allProductsStatus === 'sold' && p.status !== 'Đã bán') return false;
    if (allProductsSearch.trim()) {
      const q = allProductsSearch.trim().toLowerCase();
      const titleMatch = (p.title || '').toLowerCase().includes(q);
      const sellerMatch = (p.sellerName || '').toLowerCase().includes(q);
      if (!titleMatch && !sellerMatch) return false;
    }
    return true;
  });

  const filteredReports = reports.filter((r) => {
    if (reportStatusFilter !== 'all' && r.status !== reportStatusFilter) return false;
    if (reportSearch.trim()) {
      const q = reportSearch.trim().toLowerCase();
      const hay = `${r.productTitle || ''} ${r.reporterName || ''} ${r.reason || ''} ${r.details || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const filteredUsers = users.filter((u) => {
    if (userStatusFilter === 'active' && u.isBanned) return false;
    if (userStatusFilter === 'banned' && !u.isBanned) return false;
    if (userStatusFilter === 'verified' && !u.isVerified) return false;
    if (userSearch.trim()) {
      const q = userSearch.trim().toLowerCase();
      const hay = `${u.fullName || ''} ${u.email || ''} ${u.studentId || ''} ${u.university || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const openConfirm = (
    title: string,
    message: React.ReactNode,
    confirmLabel: string,
    tone: ConfirmTone,
    onConfirm: () => Promise<void>,
  ) => {
    setConfirmState({ title, message, confirmLabel, tone, onConfirm });
  };

  const navItems: {
    id: typeof activeTab;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    count: number | null;
    highlight?: boolean;
  }[] = [
    {
      id: 'flagged',
      label: 'Tin AI gắn cờ',
      icon: Bot,
      count: flaggedProducts.length,
      highlight: flaggedProducts.length > 0,
    },
    {
      id: 'reports',
      label: 'Báo cáo vi phạm',
      icon: Flag,
      count: pendingReportsCount,
      highlight: pendingReportsCount > 0,
    },
    {
      id: 'appeals_hidden',
      label: 'Kháng cáo & Tin đã ẩn',
      icon: ShieldAlert,
      count: appealedProducts.length + hiddenProducts.length,
      highlight: appealedProducts.length > 0,
    },
    {
      id: 'all_products',
      label: 'Tất cả tin đăng',
      icon: Package,
      count: totalAllProductsCount,
    },
    {
      id: 'users',
      label: 'Quản lý tài khoản',
      icon: Users,
      count: users.length,
    },
    {
      id: 'verifications',
      label: 'Duyệt thẻ SV',
      icon: IdCard,
      count: pendingVerificationsCount,
      highlight: (pendingVerificationsCount ?? 0) > 0,
    },
    {
      id: 'meta',
      label: 'Danh mục & Trường',
      icon: FolderKanban,
      count: null,
    },
    {
      id: 'stats',
      label: 'Thống kê',
      icon: BarChart3,
      count: null,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4 backdrop-blur-xs">
      <div className="max-w-6xl w-[95vw] h-[88vh] rounded-2xl overflow-hidden flex flex-col shadow-2xl border border-slate-200 bg-white">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200/80 bg-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/60 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 truncate">
                Quản trị Kiểm duyệt &amp; Báo cáo TNU
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Kiểm duyệt tin đăng AI gắn cờ, xử lý báo cáo, kháng cáo và quản lý tài khoản sinh viên
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                fetchDashboard();
                if (activeTab === 'users') fetchUsers();
                if (activeTab === 'all_products') fetchAllProducts();
                setTabRefreshKey((k) => k + 1);
              }}
              disabled={loading}
              className="px-3 py-2 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium rounded-lg transition disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-4 h-4 text-slate-500 ${loading ? 'animate-spin' : ''}`}
                strokeWidth={1.75}
              />
              <span className="hidden sm:inline">{loading ? 'Đang tải...' : 'Làm mới'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng bảng quản trị"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Mobile Tab Strip */}
        <div className="md:hidden border-b border-slate-200/80 bg-slate-50/70 px-3 py-2 overflow-x-auto flex items-center gap-1.5 shrink-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap inline-flex items-center gap-1.5 transition shrink-0 border ${
                  isActive
                    ? 'bg-white shadow-xs text-emerald-700 font-semibold border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border-transparent font-medium'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>{item.label}</span>
                {item.count !== null && (
                  <span
                    className={`px-1.5 py-0.5 text-[11px] leading-none rounded-md tabular-nums font-medium ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-700'
                        : item.highlight
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-slate-200/70 text-slate-600'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* 2-Column Workspace Body */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Desktop Left Sidebar */}
          <aside className="hidden md:flex md:flex-col w-60 shrink-0 border-r border-slate-200/80 bg-slate-50/70 p-3 gap-1 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 transition text-left border ${
                    isActive
                      ? 'bg-white shadow-xs text-emerald-700 font-semibold border-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 border-transparent font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                      strokeWidth={1.75}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== null && (
                    <span
                      className={`px-1.5 py-0.5 text-[11px] leading-none rounded-md tabular-nums font-medium shrink-0 ${
                        isActive
                          ? 'bg-emerald-50 text-emerald-700'
                          : item.highlight
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-slate-200/70 text-slate-600'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </aside>

          {/* Right Content Area */}
          <main className="flex-1 overflow-y-auto p-5 sm:p-6 bg-white">
            {/* 4 Minimal KPI Cards (only shown on moderation tabs) */}
            {['flagged', 'reports', 'appeals_hidden'].includes(activeTab) && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
              <div className="bg-white border border-slate-200/80 rounded-xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-500">Tin đang hiển thị</p>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                </div>
                <p className="text-2xl font-semibold tabular-nums text-slate-900 mt-2">
                  {stats.totalApproved}
                </p>
              </div>

              <div className="bg-white border border-slate-200/80 rounded-xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-500">Tin AI gắn cờ</p>
                  <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                </div>
                <p className="text-2xl font-semibold tabular-nums text-slate-900 mt-2">
                  {stats.totalFlagged}
                </p>
              </div>

              <div className="bg-white border border-slate-200/80 rounded-xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-500">Báo cáo chờ xử lý</p>
                  <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                </div>
                <p className="text-2xl font-semibold tabular-nums text-slate-900 mt-2">
                  {stats.pendingReports}
                </p>
              </div>

              <div className="bg-white border border-slate-200/80 rounded-xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-500">Kháng cáo chờ duyệt</p>
                  <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />
                </div>
                <p className="text-2xl font-semibold tabular-nums text-slate-900 mt-2">
                  {stats.pendingAppeals}
                </p>
              </div>
            </div>
            )}

            {error && (
              <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200/80 text-rose-700 rounded-xl text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>{error}</span>
              </div>
            )}

            {loading &&
            flaggedProducts.length === 0 &&
            reports.length === 0 &&
            appealedProducts.length === 0 &&
            hiddenProducts.length === 0 &&
            users.length === 0 &&
            activeTab !== 'all_products' &&
            activeTab !== 'verifications' &&
            activeTab !== 'meta' &&
            activeTab !== 'stats' ? (
              <div className="flex flex-col justify-center items-center py-16 gap-2 text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin text-emerald-600" strokeWidth={1.75} />
                <span className="text-xs font-medium">Đang tải dữ liệu hệ thống quản trị...</span>
              </div>
            ) : activeTab === 'flagged' ? (
              flaggedProducts.length === 0 ? (
                <div className="text-center py-16 bg-slate-50/60 rounded-xl border border-slate-200/80">
                  <CheckCircle2
                    className="w-8 h-8 text-emerald-600 mx-auto mb-2.5"
                    strokeWidth={1.75}
                  />
                  <p className="text-sm font-semibold text-slate-900">
                    Không có tin đăng nào bị AI gắn cờ
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Tất cả tin đăng hiện tại đều an toàn và hợp lệ.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {flaggedProducts.map((p) => (
                    <div
                      key={p.id}
                      className="bg-white rounded-xl p-4 border border-slate-200/80 flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between"
                    >
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <img
                          src={
                            p.images?.[0] ||
                            'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200'
                          }
                          alt={p.title}
                          className="w-20 h-20 rounded-lg object-cover border border-slate-100 shrink-0"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-600 rounded-md">
                              {p.category}
                            </span>
                            <span className="text-xs text-slate-400 tabular-nums">
                              {new Date(p.createdAt).toLocaleDateString('vi-VN')}
                            </span>
                          </div>
                          <h3 className="text-sm font-semibold text-slate-900 line-clamp-1">
                            {p.title}
                          </h3>
                          <p className="text-emerald-700 font-semibold text-sm tabular-nums">
                            {Number(p.price).toLocaleString('vi-VN')} đ
                          </p>
                          <p className="text-xs text-slate-500">
                            Người bán:{' '}
                            <span className="font-medium text-slate-700">{p.sellerName}</span> (
                            {p.campus || 'TNU'})
                          </p>
                        </div>
                      </div>

                      <div className="w-full lg:w-96 shrink-0 flex flex-col gap-3">
                        <div className="border-l-2 border-amber-400 bg-slate-50 px-3 py-2 text-xs text-slate-700 rounded-r-lg">
                          <span className="font-medium text-slate-900 inline-flex items-center gap-1.5 mb-0.5">
                            <AlertTriangle
                              className="w-3.5 h-3.5 text-amber-500 shrink-0"
                              strokeWidth={1.75}
                            />
                            Lý do AI gắn cờ
                          </span>
                          <p className="text-slate-600 leading-relaxed">
                            {p.moderationReason ||
                              'Nghi ngờ vi phạm quy chế hoặc chứa từ khóa nhạy cảm.'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 justify-end flex-wrap">
                          <button
                            type="button"
                            onClick={() => handlePreviewProduct(p.id)}
                            className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg transition inline-flex items-center gap-1.5"
                          >
                            <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                            Xem trước
                          </button>
                          <button
                            type="button"
                            disabled={isAnyBusy}
                            onClick={() =>
                              openConfirm(
                                'Xác nhận ẩn tin đăng',
                                <>
                                  Bạn có chắc chắn muốn ẩn tin{' '}
                                  <strong className="text-slate-900">&ldquo;{p.title}&rdquo;</strong>{' '}
                                  do vi phạm quy chế?
                                </>,
                                'Ẩn tin',
                                'danger',
                                () =>
                                  handleModerateProduct(
                                    p.id,
                                    'hidden',
                                    'Quản trị viên xác nhận vi phạm quy chế sàn sinh viên TNU'
                                  )
                              )
                            }
                            className="px-3 py-1.5 bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-medium rounded-lg transition inline-flex items-center gap-1.5 disabled:opacity-50"
                          >
                            {processingId === p.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" strokeWidth={1.75} />
                            )}
                            Ẩn tin
                          </button>
                          <button
                            type="button"
                            disabled={isAnyBusy}
                            onClick={() =>
                              openConfirm(
                                'Xác nhận duyệt hiển thị',
                                <>
                                  Cho phép tin{' '}
                                  <strong className="text-slate-900">&ldquo;{p.title}&rdquo;</strong>{' '}
                                  hiển thị công khai trên sàn?
                                </>,
                                'Duyệt hiển thị',
                                'emerald',
                                () => handleModerateProduct(p.id, 'approved')
                              )
                            }
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-lg transition inline-flex items-center gap-1.5 disabled:opacity-50"
                          >
                            {processingId === p.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                            ) : (
                              <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                            )}
                            Duyệt hiển thị
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : activeTab === 'reports' ? (
              <div className="space-y-4">
                {/* Filter & Search Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100/80 border border-slate-200/70">
                    {(
                      [
                        { value: 'all', label: 'Tất cả' },
                        { value: 'pending', label: 'Chờ xử lý' },
                        { value: 'resolved', label: 'Đã xử lý' },
                        { value: 'dismissed', label: 'Đã bỏ qua' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setReportStatusFilter(opt.value)}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition border ${
                          reportStatusFilter === opt.value
                            ? 'bg-white text-emerald-700 shadow-xs font-semibold border-slate-200/80'
                            : 'text-slate-600 hover:text-slate-900 border-transparent'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={reportSearch}
                      onChange={(e) => setReportSearch(e.target.value)}
                      placeholder="Tìm tiêu đề tin, người báo cáo..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {filteredReports.length === 0 ? (
                  <div className="text-center py-16 bg-slate-50/60 rounded-xl border border-slate-200/80">
                    <CheckCircle2
                      className="w-8 h-8 text-emerald-600 mx-auto mb-2.5"
                      strokeWidth={1.75}
                    />
                    <p className="text-sm font-semibold text-slate-900">
                      {reports.length === 0
                        ? 'Không có báo cáo vi phạm nào từ sinh viên'
                        : 'Không tìm thấy báo cáo khớp bộ lọc'}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {reports.length === 0
                        ? 'Cộng đồng đang hoạt động rất văn minh.'
                        : 'Thử thay đổi từ khóa tìm kiếm hoặc trạng thái lọc.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredReports.map((r) => (
                    <div
                      key={r.id}
                      className="bg-white rounded-xl p-4 border border-slate-200/80 flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between"
                    >
                      <div className="space-y-2 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium rounded-md border ${
                              r.status === 'pending'
                                ? 'bg-amber-50 text-amber-700 border-amber-200/70'
                                : r.status === 'resolved'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
                                : 'bg-slate-100 text-slate-600 border-slate-200/70'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                r.status === 'pending'
                                  ? 'bg-amber-500'
                                  : r.status === 'resolved'
                                  ? 'bg-emerald-500'
                                  : 'bg-slate-400'
                              }`}
                            />
                            {r.status === 'pending'
                              ? 'Chờ xử lý'
                              : r.status === 'resolved'
                              ? 'Đã ẩn tin & xử lý'
                              : 'Đã bỏ qua'}
                          </span>
                          <span className="text-xs text-slate-400 tabular-nums">
                            {new Date(r.createdAt).toLocaleString('vi-VN')}
                          </span>
                        </div>

                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">
                            {r.productTitle}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Người báo cáo:{' '}
                            <span className="font-medium text-slate-700">{r.reporterName}</span>
                          </p>
                        </div>

                        <div className="border-l-2 border-rose-400 bg-slate-50 px-3 py-2 text-xs text-slate-700 rounded-r-lg max-w-xl">
                          <span className="font-medium text-slate-900">Lý do: </span>
                          <span>{r.reason}</span>
                          {r.details && (
                            <p className="text-slate-500 mt-1">
                              Chi tiết: &ldquo;{r.details}&rdquo;
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 w-full lg:w-auto justify-end flex-wrap">
                        <button
                          type="button"
                          onClick={() => handlePreviewProduct(r.productId)}
                          className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg transition inline-flex items-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                          Xem trước
                        </button>
                        {r.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              disabled={isAnyBusy}
                              onClick={() =>
                                openConfirm(
                                  'Bỏ qua báo cáo này?',
                                  <>
                                    Báo cáo về tin{' '}
                                    <strong className="text-slate-900">&ldquo;{r.productTitle}&rdquo;</strong>{' '}
                                    sẽ được đánh dấu là đã bỏ qua và tin đăng vẫn tiếp tục hiển thị.
                                  </>,
                                  'Bỏ qua báo cáo',
                                  'warning',
                                  () => handleResolveReport(r.id, 'dismiss')
                                )
                              }
                              className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-medium rounded-lg transition disabled:opacity-50"
                            >
                              Bỏ qua
                            </button>
                            <button
                              type="button"
                              disabled={isAnyBusy}
                              onClick={() =>
                                openConfirm(
                                  'Ẩn tin & Xử lý báo cáo',
                                  <>
                                    Ẩn tin{' '}
                                    <strong className="text-slate-900">&ldquo;{r.productTitle}&rdquo;</strong>{' '}
                                    và đánh dấu toàn bộ báo cáo liên quan là đã xử lý?
                                  </>,
                                  'Ẩn tin & Xử lý',
                                  'danger',
                                  () => handleResolveReport(r.id, 'hide_product')
                                )
                              }
                              className="px-3 py-1.5 bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-medium rounded-lg transition inline-flex items-center gap-1.5 disabled:opacity-50"
                            >
                              {processingId === r.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                              ) : (
                                <EyeOff className="w-3.5 h-3.5" strokeWidth={1.75} />
                              )}
                              Ẩn tin &amp; Xử lý
                            </button>
                          </>
                        )}
                        {r.status === 'dismissed' && (
                          <button
                            type="button"
                            disabled={isAnyBusy}
                            onClick={() =>
                              openConfirm(
                                'Mở lại báo cáo?',
                                <>
                                  Đưa báo cáo về tin{' '}
                                  <strong className="text-slate-900">&ldquo;{r.productTitle}&rdquo;</strong>{' '}
                                  quay lại trạng thái chờ xử lý?
                                </>,
                                'Mở lại',
                                'warning',
                                () => handleResolveReport(r.id, 'reopen')
                              )
                            }
                            className="px-3 py-1.5 bg-white border border-amber-200 text-amber-700 hover:bg-amber-50 text-xs font-medium rounded-lg transition inline-flex items-center gap-1.5 disabled:opacity-50"
                          >
                            {processingId === r.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                            ) : (
                              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                            )}
                            Mở lại
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  </div>
                )}
              </div>
            ) : activeTab === 'appeals_hidden' ? (
              <div className="space-y-6">
                {/* Appealed Products Section */}
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                    <Inbox className="w-4 h-4 text-slate-500" strokeWidth={1.75} />
                    <span>Tin sinh viên đang kháng cáo</span>
                    <span className="px-1.5 py-0.5 text-[11px] font-medium rounded-md bg-slate-100 text-slate-600 tabular-nums">
                      {appealedProducts.length}
                    </span>
                  </h3>
                  {appealedProducts.length === 0 ? (
                    <div className="text-center py-10 text-slate-500 bg-slate-50/60 rounded-xl border border-slate-200/80 text-xs">
                      Không có yêu cầu kháng cáo nào đang chờ duyệt.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {appealedProducts.map((p) => (
                        <div
                          key={p.id}
                          className="bg-white rounded-xl p-4 border border-slate-200/80 flex flex-col lg:flex-row gap-4 items-start justify-between"
                        >
                          <div className="flex items-start gap-3.5 min-w-0 flex-1">
                            <img
                              src={
                                p.images?.[0] ||
                                'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200'
                              }
                              alt={p.title}
                              className="w-20 h-20 rounded-lg object-cover border border-slate-100 shrink-0"
                            />
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-600 rounded-md">
                                  {p.category}
                                </span>
                                <span className="text-xs text-slate-400 tabular-nums">
                                  Kháng cáo:{' '}
                                  {p.appealedAt
                                    ? new Date(p.appealedAt).toLocaleDateString('vi-VN')
                                    : 'N/A'}
                                </span>
                              </div>
                              <h4 className="text-sm font-semibold text-slate-900 line-clamp-1">
                                {p.title}
                              </h4>
                              <p className="text-emerald-700 font-semibold text-sm tabular-nums">
                                {Number(p.price).toLocaleString('vi-VN')} đ
                              </p>
                              <p className="text-xs text-slate-500">
                                Người bán:{' '}
                                <span className="font-medium text-slate-700">{p.sellerName}</span>
                              </p>
                              <p className="text-xs text-rose-600">
                                Lý do bị ẩn: {p.moderationReason || 'Vi phạm quy chế'}
                              </p>
                            </div>
                          </div>

                          <div className="w-full lg:w-96 shrink-0 space-y-2.5">
                            <div className="border-l-2 border-amber-400 bg-slate-50 px-3 py-2 text-xs text-slate-700 rounded-r-lg">
                              <span className="font-medium text-slate-900 inline-flex items-center gap-1.5 mb-0.5">
                                <MessageSquare
                                  className="w-3.5 h-3.5 text-slate-500 shrink-0"
                                  strokeWidth={1.75}
                                />
                                Nội dung kháng cáo
                              </span>
                              <p className="text-slate-600">
                                &ldquo;{p.appealReason || 'Không có nội dung chi tiết'}&rdquo;
                              </p>
                            </div>

                            <input
                              type="text"
                              placeholder="Ghi chú phản hồi ngắn (tùy chọn)..."
                              value={appealNotes[p.id] || ''}
                              onChange={(e) =>
                                setAppealNotes({
                                  ...appealNotes,
                                  [p.id]: e.target.value,
                                })
                              }
                              className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                            />

                            <div className="flex items-center gap-2 justify-end flex-wrap">
                              <button
                                type="button"
                                onClick={() => handlePreviewProduct(p.id)}
                                className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg transition inline-flex items-center gap-1.5"
                              >
                                <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                                Xem trước
                              </button>
                              <button
                                type="button"
                                disabled={isAnyBusy}
                                onClick={() =>
                                  openConfirm(
                                    'Từ chối kháng cáo?',
                                    <>
                                      Từ chối giải trình của người bán cho tin{' '}
                                      <strong className="text-slate-900">&ldquo;{p.title}&rdquo;</strong>?
                                      Tin đăng sẽ tiếp tục bị ẩn.
                                    </>,
                                    'Từ chối kháng cáo',
                                    'danger',
                                    () => handleResolveAppeal(p.id, 'reject')
                                  )
                                }
                                className="px-3 py-1.5 bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-medium rounded-lg transition inline-flex items-center gap-1.5 disabled:opacity-50"
                              >
                                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                                Từ chối
                              </button>
                              <button
                                type="button"
                                disabled={isAnyBusy}
                                onClick={() =>
                                  openConfirm(
                                    'Chấp nhận kháng cáo & Khôi phục?',
                                    <>
                                      Chấp nhận kháng cáo và khôi phục hiển thị cho tin{' '}
                                      <strong className="text-slate-900">&ldquo;{p.title}&rdquo;</strong>?
                                    </>,
                                    'Chấp nhận & Khôi phục',
                                    'emerald',
                                    () => handleResolveAppeal(p.id, 'approve')
                                  )
                                }
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-lg transition inline-flex items-center gap-1.5 disabled:opacity-50"
                              >
                                {processingId === p.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                                ) : (
                                  <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                                )}
                                Chấp nhận &amp; Khôi phục
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Hidden Products Section */}
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                    <EyeOff className="w-4 h-4 text-slate-500" strokeWidth={1.75} />
                    <span>Tin đang bị ẩn</span>
                    <span className="px-1.5 py-0.5 text-[11px] font-medium rounded-md bg-slate-100 text-slate-600 tabular-nums">
                      {hiddenProducts.length}
                    </span>
                  </h3>
                  {hiddenProducts.length === 0 ? (
                    <div className="text-center py-10 text-slate-500 bg-slate-50/60 rounded-xl border border-slate-200/80 text-xs">
                      Không có tin đăng nào đang bị ẩn.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {hiddenProducts.map((p) => (
                        <div
                          key={p.id}
                          className="bg-white rounded-xl p-4 border border-slate-200/80 flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between"
                        >
                          <div className="flex items-start gap-3.5 min-w-0 flex-1">
                            <img
                              src={
                                p.images?.[0] ||
                                'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200'
                              }
                              alt={p.title}
                              className="w-20 h-20 rounded-lg object-cover border border-slate-100 shrink-0"
                            />
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-600 rounded-md">
                                  {p.category}
                                </span>
                                <span className="text-xs text-slate-400 tabular-nums">
                                  {new Date(p.createdAt).toLocaleDateString('vi-VN')}
                                </span>
                              </div>
                              <h4 className="text-sm font-semibold text-slate-900 line-clamp-1">
                                {p.title}
                              </h4>
                              <p className="text-emerald-700 font-semibold text-sm tabular-nums">
                                {Number(p.price).toLocaleString('vi-VN')} đ
                              </p>
                              <p className="text-xs text-slate-500">
                                Người bán:{' '}
                                <span className="font-medium text-slate-700">{p.sellerName}</span>
                              </p>
                              <p className="text-xs text-rose-600">
                                Lý do ẩn: {p.moderationReason || 'Vi phạm quy định'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 justify-end flex-wrap w-full lg:w-auto shrink-0">
                            <button
                              type="button"
                              onClick={() => handlePreviewProduct(p.id)}
                              className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg transition inline-flex items-center gap-1.5"
                            >
                              <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                              Xem trước
                            </button>
                            <button
                              type="button"
                              disabled={isAnyBusy}
                              onClick={() =>
                                openConfirm(
                                  'Xóa vĩnh viễn tin đăng?',
                                  <>
                                    Hành động này sẽ xóa vĩnh viễn tin{' '}
                                    <strong className="text-slate-900">&ldquo;{p.title}&rdquo;</strong>{' '}
                                    và không thể khôi phục.
                                  </>,
                                  'Xóa vĩnh viễn',
                                  'danger',
                                  () => handleAdminDeleteProduct(p.id)
                                )
                              }
                              className="px-3 py-1.5 bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-medium rounded-lg transition inline-flex items-center gap-1.5 disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                              Xóa vĩnh viễn
                            </button>
                            <button
                              type="button"
                              disabled={isAnyBusy}
                              onClick={() =>
                                openConfirm(
                                  'Khôi phục hiển thị tin đăng?',
                                  <>
                                    Khôi phục tin{' '}
                                    <strong className="text-slate-900">&ldquo;{p.title}&rdquo;</strong>{' '}
                                    hiển thị trở lại trên sàn?
                                  </>,
                                  'Khôi phục hiển thị',
                                  'emerald',
                                  () => handleModerateProduct(p.id, 'approved')
                                )
                              }
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-lg transition inline-flex items-center gap-1.5 disabled:opacity-50"
                            >
                              {processingId === p.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                              ) : (
                                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                              )}
                              Khôi phục hiển thị
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : activeTab === 'all_products' ? (
              <div className="space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                  <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100/80 border border-slate-200/70">
                    {(
                      [
                        { value: 'all', label: 'Tất cả' },
                        { value: 'approved', label: 'Đang hiển thị' },
                        { value: 'flagged', label: 'AI gắn cờ' },
                        { value: 'hidden', label: 'Đang bị ẩn' },
                        { value: 'sold', label: 'Đã bán' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setAllProductsStatus(opt.value)}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition border ${
                          allProductsStatus === opt.value
                            ? 'bg-white text-emerald-700 shadow-xs font-semibold border-slate-200/80'
                            : 'text-slate-600 hover:text-slate-900 border-transparent'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full lg:w-72">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={allProductsSearch}
                      onChange={(e) => setAllProductsSearch(e.target.value)}
                      placeholder="Tìm theo tiêu đề tin hoặc người bán..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {loadingAllProducts && allProducts.length === 0 ? (
                  <div className="flex flex-col justify-center items-center py-16 gap-2 text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin text-emerald-600" strokeWidth={1.75} />
                    <span className="text-xs font-medium">Đang tải danh sách tất cả tin đăng...</span>
                  </div>
                ) : filteredAllProducts.length === 0 ? (
                  <div className="text-center py-16 bg-slate-50/60 rounded-xl border border-slate-200/80">
                    <Package className="w-8 h-8 text-slate-400 mx-auto mb-2.5" strokeWidth={1.75} />
                    <p className="text-sm font-semibold text-slate-900">
                      Không tìm thấy tin đăng phù hợp
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredAllProducts.map((p) => {
                      const isHidden = p.moderationStatus === 'hidden';
                      const isFlagged = p.moderationStatus === 'flagged';
                      const isSold = p.status === 'Đã bán';
                      return (
                        <div
                          key={p.id}
                          className="bg-white rounded-xl p-3.5 border border-slate-200/80 flex flex-col lg:flex-row gap-3.5 items-start lg:items-center justify-between"
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <img
                              src={
                                p.images?.[0] ||
                                'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200'
                              }
                              alt={p.title}
                              className="w-16 h-16 rounded-lg object-cover border border-slate-100 shrink-0"
                            />
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-600 rounded-md">
                                  {p.category}
                                </span>
                                {isHidden ? (
                                  <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-rose-50 text-rose-700 border border-rose-200/70">
                                    Đang bị ẩn
                                  </span>
                                ) : isFlagged ? (
                                  <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-amber-50 text-amber-700 border border-amber-200/70">
                                    AI gắn cờ
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                                    Đang hiển thị
                                  </span>
                                )}
                                <span
                                  className={`px-2 py-0.5 text-[11px] font-medium rounded-md border ${
                                    isSold
                                      ? 'bg-slate-100 text-slate-600 border-slate-200'
                                      : p.status === 'Đã giữ chỗ'
                                      ? 'bg-amber-50 text-amber-700 border-amber-200/70'
                                      : 'bg-white text-slate-600 border-slate-200'
                                  }`}
                                >
                                  {p.status}
                                </span>
                                <span className="text-[11px] text-slate-400 tabular-nums">
                                  {new Date(p.createdAt).toLocaleDateString('vi-VN')}
                                </span>
                              </div>
                              <h4 className="text-sm font-semibold text-slate-900 line-clamp-1">
                                {p.title}
                              </h4>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                                <span className="text-emerald-700 font-semibold tabular-nums">
                                  {Number(p.price).toLocaleString('vi-VN')} đ
                                </span>
                                <span className="text-slate-500">
                                  Người bán:{' '}
                                  <span className="font-medium text-slate-700">{p.sellerName}</span>
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 justify-end flex-wrap w-full lg:w-auto shrink-0">
                            <button
                              type="button"
                              onClick={() => handlePreviewProduct(p.id)}
                              className="px-2.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg transition inline-flex items-center gap-1.5"
                            >
                              <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                              Xem trước
                            </button>
                            {!isHidden && (
                              <button
                                type="button"
                                disabled={isAnyBusy}
                                onClick={() =>
                                  openConfirm(
                                    'Xác nhận ẩn tin đăng',
                                    <>
                                      Bạn có chắc chắn muốn ẩn tin{' '}
                                      <strong className="text-slate-900">&ldquo;{p.title}&rdquo;</strong>?
                                    </>,
                                    'Ẩn tin',
                                    'warning',
                                    () =>
                                      handleModerateProduct(
                                        p.id,
                                        'hidden',
                                        'Quản trị viên ẩn tin do vi phạm quy chế sàn TNU'
                                      )
                                  )
                                }
                                className="px-2.5 py-1.5 bg-white border border-amber-200 text-amber-700 hover:bg-amber-50 text-xs font-medium rounded-lg transition inline-flex items-center gap-1.5 disabled:opacity-50"
                              >
                                <EyeOff className="w-3.5 h-3.5" strokeWidth={1.75} />
                                Ẩn tin
                              </button>
                            )}
                            {p.moderationStatus !== 'approved' && (
                              <button
                                type="button"
                                disabled={isAnyBusy}
                                onClick={() =>
                                  openConfirm(
                                    'Khôi phục hiển thị tin đăng?',
                                    <>
                                      Khôi phục tin{' '}
                                      <strong className="text-slate-900">&ldquo;{p.title}&rdquo;</strong>{' '}
                                      hiển thị công khai trên sàn?
                                    </>,
                                    'Khôi phục hiển thị',
                                    'emerald',
                                    () => handleModerateProduct(p.id, 'approved')
                                  )
                                }
                                className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-lg transition inline-flex items-center gap-1.5 disabled:opacity-50"
                              >
                                {processingId === p.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                                ) : (
                                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                                )}
                                Khôi phục hiển thị
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isAnyBusy}
                              onClick={() =>
                                openConfirm(
                                  'Xóa vĩnh viễn tin đăng?',
                                  <>
                                    Xóa vĩnh viễn tin{' '}
                                    <strong className="text-slate-900">&ldquo;{p.title}&rdquo;</strong>{' '}
                                    khỏi hệ thống? Hành động này không thể hoàn tác.
                                  </>,
                                  'Xóa vĩnh viễn',
                                  'danger',
                                  () => handleAdminDeleteProduct(p.id)
                                )
                              }
                              className="px-2.5 py-1.5 bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-medium rounded-lg transition inline-flex items-center gap-1.5 disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                              Xóa vĩnh viễn
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : activeTab === 'users' ? (
              /* Users Management Tab */
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <Users className="w-4 h-4 text-slate-500" strokeWidth={1.75} />
                    <span>Danh sách tài khoản sinh viên &amp; Quản trị viên</span>
                  </h3>
                  <button
                    type="button"
                    onClick={fetchUsers}
                    className="px-3 py-1.5 bg-white border border-slate-200 text-xs font-medium rounded-lg text-slate-700 hover:bg-slate-50 transition inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.75} />
                    Làm mới danh sách
                  </button>
                </div>

                {/* Filter & Search Bar for Users */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100/80 border border-slate-200/70">
                    {(
                      [
                        { value: 'all', label: 'Tất cả' },
                        { value: 'active', label: 'Đang hoạt động' },
                        { value: 'banned', label: 'Đã khóa' },
                        { value: 'verified', label: 'Đã xác thực' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setUserStatusFilter(opt.value)}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition border ${
                          userStatusFilter === opt.value
                            ? 'bg-white text-emerald-700 shadow-xs font-semibold border-slate-200/80'
                            : 'text-slate-600 hover:text-slate-900 border-transparent'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Tìm tên, email, MSSV, trường..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {filteredUsers.length === 0 ? (
                  <div className="text-center py-16 text-slate-500 bg-slate-50/60 rounded-xl border border-slate-200/80 text-xs">
                    {users.length === 0
                      ? 'Không có tài khoản nào trong hệ thống.'
                      : 'Không tìm thấy tài khoản khớp bộ lọc.'}
                  </div>
                ) : (
                  <div className="bg-white rounded-xl border border-slate-200/80 overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200/80 text-slate-500 font-medium">
                            <th className="px-4 py-3 font-medium">Họ tên &amp; Email</th>
                            <th className="px-4 py-3 font-medium">
                              <div>Số điện thoại</div>
                              <div className="text-[10px] font-normal text-slate-400">
                                Che theo chính sách bảo vệ dữ liệu cá nhân
                              </div>
                            </th>
                            <th className="px-4 py-3 font-medium">MSSV / Trường</th>
                            <th className="px-4 py-3 font-medium">Xác thực thẻ</th>
                            <th className="px-4 py-3 font-medium">Vai trò</th>
                            <th className="px-4 py-3 font-medium">Trạng thái</th>
                            <th className="px-4 py-3 font-medium text-right">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          {filteredUsers.map((u) => (
                            <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                              <td className="px-4 py-3">
                                <div className="font-semibold text-slate-900">{u.fullName}</div>
                                <div className="text-slate-500 mt-0.5">{u.email}</div>
                              </td>
                              <td className="px-4 py-3">
                                {u.phone ? (
                                  <span className="font-medium text-slate-800 tabular-nums">
                                    {u.phone}
                                  </span>
                                ) : (
                                  <span className="text-slate-400 italic">
                                    Đã ẩn theo quyền riêng tư
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <div className="font-medium text-slate-800 tabular-nums">
                                  {u.studentId || 'Chưa cập nhật'}
                                </div>
                                <div className="text-slate-500 mt-0.5">{u.university || 'TNU'}</div>
                              </td>
                              <td className="px-4 py-3">
                                {u.isVerified ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                                    <Check className="w-3 h-3" strokeWidth={2} />
                                    Đã xác thực
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200/70">
                                    Chưa xác thực
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                                    u.role === 'admin'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
                                      : 'bg-slate-100 text-slate-600 border-slate-200/70'
                                  }`}
                                >
                                  {u.role === 'admin' ? 'Quản trị viên' : 'Sinh viên'}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                {u.isBanned ? (
                                  <div>
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200/70">
                                      <Lock className="w-3 h-3" strokeWidth={1.75} />
                                      Đã khóa đăng tin
                                    </span>
                                    {u.banReason && (
                                      <div className="text-[11px] text-rose-600 mt-1 max-w-xs">
                                        Lý do: {u.banReason}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    Hoạt động
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right">
                                {u.role !== 'admin' &&
                                  (u.isBanned ? (
                                    <button
                                      type="button"
                                      disabled={isAnyBusy}
                                      onClick={() =>
                                        openConfirm(
                                          'Mở khóa tài khoản?',
                                          <>
                                            Mở khóa quyền đăng tin và sử dụng sàn cho{' '}
                                            <strong className="text-slate-900">{u.fullName}</strong> ({u.email})?
                                          </>,
                                          'Mở khóa',
                                          'emerald',
                                          () => handleToggleUserBan(u)
                                        )
                                      }
                                      className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg text-xs transition inline-flex items-center gap-1.5 disabled:opacity-50"
                                    >
                                      {processingId === u.id ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                                      ) : (
                                        <Unlock className="w-3.5 h-3.5" strokeWidth={1.75} />
                                      )}
                                      Mở khóa
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={isAnyBusy}
                                      onClick={() => setBanModalUser(u)}
                                      className="px-2.5 py-1.5 bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 font-medium rounded-lg text-xs transition inline-flex items-center gap-1.5 disabled:opacity-50"
                                    >
                                      <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
                                      Khóa đăng tin
                                    </button>
                                  ))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            {activeTab === 'verifications' && (
              <AdminVerificationsTab
                refreshKey={tabRefreshKey}
                onUpdated={() => {
                  fetchUsers();
                  onActionSuccess();
                }}
                onPendingCountChange={setPendingVerificationsCount}
              />
            )}

            {activeTab === 'meta' && (
              <AdminMetaTab
                refreshKey={tabRefreshKey}
                onMetaChange={onMetaChange}
              />
            )}

            {activeTab === 'stats' && <AdminStatsTab refreshKey={tabRefreshKey} />}
          </main>
        </div>
      </div>

      {/* Ban Reason Input Modal */}
      {banModalUser && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-5 border border-slate-200 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Ban className="w-4 h-4 text-rose-600" strokeWidth={1.75} />
              Khóa quyền đăng tin của tài khoản
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Bạn đang khóa tài khoản của{' '}
              <span className="font-semibold text-slate-900">{banModalUser.fullName}</span> (
              {banModalUser.email}). Vui lòng nhập lý do khóa bắt buộc:
            </p>
            <textarea
              rows={3}
              placeholder="Nhập lý do vi phạm (ví dụ: Đăng bán hàng cấm, lừa đảo sinh viên...)"
              value={banReasonInput}
              onChange={(e) => setBanReasonInput(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-rose-400"
            />
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={processingId === banModalUser.id}
                onClick={() => {
                  setBanModalUser(null);
                  setBanReasonInput('');
                }}
                className="px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium rounded-lg text-xs transition disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={processingId === banModalUser.id}
                onClick={() => handleToggleUserBan(banModalUser)}
                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-medium rounded-lg text-xs transition disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {processingId === banModalUser.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Xác nhận khóa</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Preview Sub-Modal */}
      {previewProductId && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200/80 bg-white">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Eye className="w-4 h-4 text-emerald-600" strokeWidth={1.75} />
                Xem trước bài viết chi tiết
              </h3>
              <button
                type="button"
                onClick={() => {
                  setPreviewProductId(null);
                  setPreviewProduct(null);
                }}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {loadingPreview ? (
                <div className="flex flex-col justify-center items-center py-16 gap-2 text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin text-emerald-600" strokeWidth={1.75} />
                  <span className="text-xs">Đang tải chi tiết bài viết...</span>
                </div>
              ) : previewProduct ? (
                <div className="space-y-4">
                  {/* Images */}
                  {previewProduct.images && previewProduct.images.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {previewProduct.images.map((img: string, idx: number) => (
                        <img
                          key={idx}
                          src={img}
                          alt={`Product image ${idx + 1}`}
                          className="w-full h-32 object-cover rounded-lg border border-slate-100"
                        />
                      ))}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-700 rounded-md">
                        {previewProduct.category}
                      </span>
                      <span className="px-2 py-0.5 text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/70 rounded-md">
                        {previewProduct.condition}
                      </span>
                      <span className="text-xs text-slate-400 tabular-nums">
                        Đăng ngày: {new Date(previewProduct.createdAt).toLocaleString('vi-VN')}
                      </span>
                    </div>

                    <h2 className="text-lg font-semibold text-slate-900">
                      {previewProduct.title}
                    </h2>

                    <p className="text-xl font-semibold text-emerald-700 tabular-nums">
                      {Number(previewProduct.price).toLocaleString('vi-VN')} đ
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 border border-slate-200/70 p-4 rounded-xl text-xs">
                    <div>
                      <span className="text-slate-500 block">Trường / Campus</span>
                      <span className="font-semibold text-slate-900 mt-0.5 block">
                        {previewProduct.university || previewProduct.campus || 'TNU'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Khu vực</span>
                      <span className="font-semibold text-slate-900 mt-0.5 block">
                        {previewProduct.area || previewProduct.location || 'Toàn tỉnh'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Người bán</span>
                      <span className="font-semibold text-slate-900 mt-0.5 block">
                        {previewProduct.sellerName}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Số điện thoại / Zalo</span>
                      {previewProduct.sellerPhone ? (
                        <span className="font-semibold text-slate-900 mt-0.5 block tabular-nums">
                          {previewProduct.sellerPhone}
                        </span>
                      ) : (
                        <span className="text-slate-500 italic mt-0.5 block">
                          Đã ẩn theo quyền riêng tư
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Che theo chính sách bảo vệ dữ liệu cá nhân
                      </span>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-medium text-slate-500 mb-1.5">
                      Mô tả chi tiết sản phẩm
                    </h4>
                    <div className="bg-slate-50 border border-slate-200/70 p-4 rounded-xl text-slate-700 text-xs leading-relaxed whitespace-pre-line">
                      {previewProduct.description || 'Không có mô tả chi tiết.'}
                    </div>
                  </div>

                  {previewProduct.moderationReason && (
                    <div className="border-l-2 border-amber-400 bg-slate-50 px-3.5 py-2.5 rounded-r-lg text-xs text-slate-700">
                      <span className="font-medium text-slate-900 inline-flex items-center gap-1.5 mb-1">
                        <AlertTriangle
                          className="w-3.5 h-3.5 text-amber-500 shrink-0"
                          strokeWidth={1.75}
                        />
                        Lý do AI/QTV gắn cờ / ẩn tin
                      </span>
                      <p className="text-slate-600">{previewProduct.moderationReason}</p>
                    </div>
                  )}

                  {previewProduct.appealReason && (
                    <div className="border-l-2 border-slate-400 bg-slate-50 px-3.5 py-2.5 rounded-r-lg text-xs text-slate-700">
                      <span className="font-medium text-slate-900 inline-flex items-center gap-1.5 mb-1">
                        <MessageSquare
                          className="w-3.5 h-3.5 text-slate-500 shrink-0"
                          strokeWidth={1.75}
                        />
                        Nội dung giải trình kháng cáo của sinh viên
                      </span>
                      <p className="text-slate-600">{previewProduct.appealReason}</p>
                      {previewProduct.appealNote && (
                        <div className="mt-2 pt-2 border-t border-slate-200 font-medium text-slate-800">
                          Phản hồi của QTV: {previewProduct.appealNote}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-16 text-slate-500 text-xs">
                  Không tìm thấy thông tin bài viết.
                </div>
              )}
            </div>

            <div className="flex items-center justify-end px-5 py-3 border-t border-slate-200/80 bg-slate-50/70">
              <button
                type="button"
                onClick={() => {
                  setPreviewProductId(null);
                  setPreviewProduct(null);
                }}
                className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium rounded-lg text-xs transition"
              >
                Đóng xem trước
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmActionModal
        isOpen={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel || 'Xác nhận'}
        tone={confirmState?.tone || 'danger'}
        loading={isAnyBusy}
        onCancel={() => {
          if (!isAnyBusy) setConfirmState(null);
        }}
        onConfirm={() => {
          confirmState?.onConfirm();
        }}
      />
    </div>
  );
};
