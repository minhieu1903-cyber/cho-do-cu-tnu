import React, { useState, useEffect } from 'react';
import { API_URL } from '../config.js';
import {
  Eye,
  X,
  Shield,
  Ban,
} from 'lucide-react';
import { AdminVerificationsTab } from './admin/AdminVerificationsTab';
import { AdminMetaTab } from './admin/AdminMetaTab';
import { AdminStatsTab } from './admin/AdminStatsTab';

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
    'flagged' | 'reports' | 'appeals_hidden' | 'users' | 'verifications' | 'meta' | 'stats'
  >('flagged');
  const [tabRefreshKey, setTabRefreshKey] = useState(0);
  const [pendingVerificationsCount, setPendingVerificationsCount] = useState<number | null>(null);
  const [flaggedProducts, setFlaggedProducts] = useState<any[]>([]);
  const [hiddenProducts, setHiddenProducts] = useState<any[]>([]);
  const [appealedProducts, setAppealedProducts] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [stats, setStats] = useState({
    totalApproved: 0,
    totalFlagged: 0,
    totalHidden: 0,
    pendingReports: 0,
    pendingAppeals: 0,
  });
  const [error, setError] = useState<string | null>(null);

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

  useEffect(() => {
    if (isOpen) {
      fetchDashboard();
      if (activeTab === 'users') {
        fetchUsers();
      }
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && activeTab === 'users') {
      fetchUsers();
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

  const handleModerateProduct = async (
    id: string,
    status: 'approved' | 'hidden',
    reason?: string
  ) => {
    try {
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
      if (!res.ok) throw new Error('Thao tác thất bại');
      await fetchDashboard();
      onActionSuccess();
    } catch (err: any) {
      alert(err.message || 'Có lỗi xảy ra');
    }
  };

  const handleResolveAppeal = async (
    id: string,
    action: 'approve' | 'reject'
  ) => {
    try {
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
      if (!res.ok) throw new Error('Thao tác xử lý kháng cáo thất bại');
      await fetchDashboard();
      onActionSuccess();
    } catch (err: any) {
      alert(err.message || 'Có lỗi xảy ra');
    }
  };

  const handleResolveReport = async (
    reportId: string,
    action: 'hide_product' | 'dismiss'
  ) => {
    try {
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
      if (!res.ok) throw new Error('Thao tác thất bại');
      await fetchDashboard();
      onActionSuccess();
    } catch (err: any) {
      alert(err.message || 'Có lỗi xảy ra');
    }
  };

  const handleToggleUserBan = async (user: any) => {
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
      await fetchUsers();
      onActionSuccess();
    } catch (err: any) {
      alert(err.message || 'Có lỗi xảy ra');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Shield className="w-6 h-6 text-blue-600 dark:text-blue-400" /> Quản
              trị Kiểm duyệt & Báo cáo TNU
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Kiểm duyệt tin đăng AI gắn cờ, xử lý báo cáo, kháng cáo và quản lý
              tài khoản sinh viên
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stats Cards & Refresh */}
        <div className="p-6 bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
            <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 rounded-xl p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                  Tin đang hiển thị
                </p>
                <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                  {stats.totalApproved}
                </p>
              </div>
              <span className="text-2xl">✅</span>
            </div>

            <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-xl p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                  Tin AI gắn cờ
                </p>
                <p className="text-2xl font-bold text-amber-700 dark:text-amber-300">
                  {stats.totalFlagged}
                </p>
              </div>
              <span className="text-2xl">⚠️</span>
            </div>

            <div className="bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900/50 rounded-xl p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-purple-600 dark:text-purple-400 uppercase tracking-wider">
                  Báo cáo chờ xử lý
                </p>
                <p className="text-2xl font-bold text-purple-700 dark:text-purple-300">
                  {stats.pendingReports}
                </p>
              </div>
              <span className="text-2xl">🚩</span>
            </div>

            <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 rounded-xl p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                  Kháng cáo chờ duyệt
                </p>
                <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">
                  {stats.pendingAppeals}
                </p>
              </div>
              <span className="text-2xl">🛡️</span>
            </div>
          </div>

          <button
            onClick={() => {
              fetchDashboard();
              if (activeTab === 'users') fetchUsers();
              setTabRefreshKey((k) => k + 1);
            }}
            disabled={loading}
            className="whitespace-nowrap px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl shadow-sm transition disabled:opacity-50 flex items-center gap-2"
          >
            {loading ? 'Đang tải...' : '🔄 Làm mới'}
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 px-6 bg-white dark:bg-slate-900 overflow-x-auto">
          <button
            onClick={() => setActiveTab('flagged')}
            className={`py-3 px-6 font-semibold text-sm border-b-2 transition flex items-center gap-2 shrink-0 ${
              activeTab === 'flagged'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <span>🤖 Tin AI gắn cờ</span>
            <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
              {flaggedProducts.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('reports')}
            className={`py-3 px-6 font-semibold text-sm border-b-2 transition flex items-center gap-2 shrink-0 ${
              activeTab === 'reports'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <span>🚩 Báo cáo vi phạm</span>
            <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-300">
              {reports.filter((r) => r.status === 'pending').length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('appeals_hidden')}
            className={`py-3 px-6 font-semibold text-sm border-b-2 transition flex items-center gap-2 shrink-0 ${
              activeTab === 'appeals_hidden'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <span>🛡️ Kháng cáo & Tin đã ẩn</span>
            <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300">
              {appealedProducts.length + hiddenProducts.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`py-3 px-6 font-semibold text-sm border-b-2 transition flex items-center gap-2 shrink-0 ${
              activeTab === 'users'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <span>👥 Quản lý tài khoản</span>
            <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
              {users.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('verifications')}
            className={`py-3 px-6 font-semibold text-sm border-b-2 transition flex items-center gap-2 shrink-0 ${
              activeTab === 'verifications'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <span>🪪 Duyệt thẻ SV</span>
            {pendingVerificationsCount !== null && (
              <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                {pendingVerificationsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('meta')}
            className={`py-3 px-6 font-semibold text-sm border-b-2 transition flex items-center gap-2 shrink-0 ${
              activeTab === 'meta'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <span>🗂️ Danh mục & Trường</span>
          </button>

          <button
            onClick={() => setActiveTab('stats')}
            className={`py-3 px-6 font-semibold text-sm border-b-2 transition flex items-center gap-2 shrink-0 ${
              activeTab === 'stats'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <span>📊 Thống kê</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/30 dark:bg-slate-950/30">
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
              {error}
            </div>
          )}

          {loading &&
          flaggedProducts.length === 0 &&
          reports.length === 0 &&
          appealedProducts.length === 0 &&
          hiddenProducts.length === 0 &&
          users.length === 0 ? (
            <div className="flex justify-center items-center py-12 text-slate-400">
              Đang tải dữ liệu hệ thống quản trị...
            </div>
          ) : activeTab === 'flagged' ? (
            flaggedProducts.length === 0 ? (
              <div className="text-center py-16 text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                <p className="text-lg">🎉 Không có tin đăng nào bị AI gắn cờ!</p>
                <p className="text-sm text-slate-500 mt-1">
                  Tất cả tin đăng hiện tại đều an toàn và hợp lệ.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {flaggedProducts.map((p) => (
                  <div
                    key={p.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row gap-4 items-start md:items-center justify-between"
                  >
                    <div className="flex items-center gap-4">
                      <img
                        src={
                          p.images?.[0] ||
                          'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200'
                        }
                        alt={p.title}
                        className="w-20 h-20 object-cover rounded-xl border border-slate-200 dark:border-slate-800 shrink-0"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 rounded-md">
                            {p.category}
                          </span>
                          <span className="text-xs text-slate-400">
                            {new Date(p.createdAt).toLocaleDateString('vi-VN')}
                          </span>
                        </div>
                        <h3 className="font-bold text-slate-900 dark:text-white mt-1">
                          {p.title}
                        </h3>
                        <p className="text-emerald-600 dark:text-emerald-400 font-semibold text-sm">
                          {Number(p.price).toLocaleString('vi-VN')} đ
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Người bán:{' '}
                          <span className="font-medium">{p.sellerName}</span> (
                          {p.campus || 'TNU'})
                        </p>
                      </div>
                    </div>

                    <div className="w-full md:w-auto flex flex-col gap-3">
                      <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-xl text-xs text-red-700 dark:text-red-300 max-w-sm">
                        <span className="font-semibold block mb-0.5">
                          ⚠️ Lý do AI gắn cờ:
                        </span>
                        {p.moderationReason ||
                          'Nghi ngờ vi phạm quy chế hoặc chứa từ khóa nhạy cảm.'}
                      </div>

                      <div className="flex items-center gap-2 justify-end flex-wrap">
                        <button
                          onClick={() => handlePreviewProduct(p.id)}
                          className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl shadow-xs transition flex items-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" /> Xem trước bài viết
                        </button>
                        <button
                          onClick={() => handleModerateProduct(p.id, 'approved')}
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-xs transition"
                        >
                          ✅ Duyệt cho hiển thị
                        </button>
                        <button
                          onClick={() =>
                            handleModerateProduct(
                              p.id,
                              'hidden',
                              'Quản trị viên xác nhận vi phạm quy chế sàn sinh viên TNU'
                            )
                          }
                          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl shadow-xs transition"
                        >
                          🚫 Ẩn tin vi phạm
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : activeTab === 'reports' ? (
            reports.length === 0 ? (
              <div className="text-center py-16 text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                <p className="text-lg">
                  🎉 Không có báo cáo vi phạm nào từ sinh viên!
                </p>
                <p className="text-sm text-slate-500 mt-1">
                  Cộng đồng đang hoạt động rất văn minh.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {reports.map((r) => (
                  <div
                    key={r.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row gap-4 items-start md:items-center justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 text-xs font-semibold rounded-md ${
                            r.status === 'pending'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                              : r.status === 'resolved'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {r.status === 'pending'
                            ? 'Chờ xử lý'
                            : r.status === 'resolved'
                            ? 'Đã ẩn tin & xử lý'
                            : 'Đã bỏ qua'}
                        </span>
                        <span className="text-xs text-slate-400">
                          {new Date(r.createdAt).toLocaleString('vi-VN')}
                        </span>
                      </div>

                      <h3 className="font-bold text-slate-900 dark:text-white text-base">
                        Sản phẩm: {r.productTitle}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Người báo cáo:{' '}
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {r.reporterName}
                        </span>
                      </p>
                      <p className="text-xs text-red-600 dark:text-red-400 font-medium">
                        Lý do: {r.reason}
                      </p>
                      {r.details && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 italic bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg mt-1">
                          Chi tiết: "{r.details}"
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 w-full md:w-auto justify-end flex-wrap">
                      <button
                        onClick={() => handlePreviewProduct(r.productId)}
                        className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl shadow-xs transition flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" /> Xem trước bài viết
                      </button>
                      {r.status === 'pending' && (
                        <>
                          <button
                            onClick={() =>
                              handleResolveReport(r.id, 'hide_product')
                            }
                            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl shadow-xs transition"
                          >
                            🛡️ Ẩn tin & Xử lý
                          </button>
                          <button
                            onClick={() => handleResolveReport(r.id, 'dismiss')}
                            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl transition"
                          >
                            Bỏ qua
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : activeTab === 'appeals_hidden' ? (
            <div className="space-y-6">
              {/* Appealed Products Section */}
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base mb-3 flex items-center gap-2">
                  <span>📨 Tin sinh viên đang kháng cáo</span>
                  <span className="px-2 py-0.5 text-xs rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300">
                    {appealedProducts.length}
                  </span>
                </h3>
                {appealedProducts.length === 0 ? (
                  <div className="text-center py-10 text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-sm">
                    Không có yêu cầu kháng cáo nào đang chờ duyệt.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {appealedProducts.map((p) => (
                      <div
                        key={p.id}
                        className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row gap-4 items-start md:items-center justify-between"
                      >
                        <div className="flex items-center gap-4">
                          <img
                            src={
                              p.images?.[0] ||
                              'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200'
                            }
                            alt={p.title}
                            className="w-20 h-20 object-cover rounded-xl border border-slate-200 dark:border-slate-800 shrink-0"
                          />
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 rounded-md">
                                {p.category}
                              </span>
                              <span className="text-xs text-slate-400">
                                Ngày kháng cáo:{' '}
                                {p.appealedAt
                                  ? new Date(
                                      p.appealedAt
                                    ).toLocaleDateString('vi-VN')
                                  : 'N/A'}
                              </span>
                            </div>
                            <h4 className="font-bold text-slate-900 dark:text-white">
                              {p.title}
                            </h4>
                            <p className="text-emerald-600 dark:text-emerald-400 font-semibold text-sm">
                              {Number(p.price).toLocaleString('vi-VN')} đ
                            </p>
                            <p className="text-xs text-slate-500">
                              Người bán:{' '}
                              <span className="font-medium">
                                {p.sellerName}
                              </span>
                            </p>
                            <p className="text-xs text-red-600 dark:text-red-400">
                              Lý do bị ẩn:{' '}
                              {p.moderationReason || 'Vi phạm quy chế'}
                            </p>
                          </div>
                        </div>

                        <div className="w-full md:w-80 space-y-3">
                          <div className="p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/50 rounded-xl text-xs text-blue-800 dark:text-blue-200">
                            <span className="font-semibold block mb-0.5">
                              💬 Nội dung kháng cáo của sinh viên:
                            </span>
                            "{p.appealReason || 'Không có nội dung chi tiết'}"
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
                            className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />

                          <div className="flex items-center gap-2 justify-end flex-wrap">
                            <button
                              onClick={() => handlePreviewProduct(p.id)}
                              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl shadow-xs transition flex items-center gap-1.5"
                            >
                              <Eye className="w-3.5 h-3.5" /> Xem trước
                            </button>
                            <button
                              onClick={() =>
                                handleResolveAppeal(p.id, 'approve')
                              }
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-xs transition"
                            >
                              ✅ Chấp nhận & Khôi phục
                            </button>
                            <button
                              onClick={() =>
                                handleResolveAppeal(p.id, 'reject')
                              }
                              className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl shadow-xs transition"
                            >
                              ❌ Từ chối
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
                <h3 className="font-bold text-slate-900 dark:text-white text-base mb-3 flex items-center gap-2">
                  <span>🚫 Tin đang bị ẩn (Xem lại nếu ẩn nhầm)</span>
                  <span className="px-2 py-0.5 text-xs rounded-full bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300">
                    {hiddenProducts.length}
                  </span>
                </h3>
                {hiddenProducts.length === 0 ? (
                  <div className="text-center py-10 text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-sm">
                    Không có tin đăng nào đang bị ẩn.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {hiddenProducts.map((p) => (
                      <div
                        key={p.id}
                        className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row gap-4 items-start md:items-center justify-between"
                      >
                        <div className="flex items-center gap-4">
                          <img
                            src={
                              p.images?.[0] ||
                              'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200'
                            }
                            alt={p.title}
                            className="w-20 h-20 object-cover rounded-xl border border-slate-200 dark:border-slate-800 shrink-0"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 rounded-md">
                                {p.category}
                              </span>
                              <span className="text-xs text-slate-400">
                                {new Date(p.createdAt).toLocaleDateString(
                                  'vi-VN'
                                )}
                              </span>
                            </div>
                            <h4 className="font-bold text-slate-900 dark:text-white mt-1">
                              {p.title}
                            </h4>
                            <p className="text-emerald-600 dark:text-emerald-400 font-semibold text-sm">
                              {Number(p.price).toLocaleString('vi-VN')} đ
                            </p>
                            <p className="text-xs text-slate-500">
                              Người bán: <span className="font-medium">{p.sellerName}</span>
                            </p>
                            <p className="text-xs text-red-600 mt-1">
                              Lý do ẩn:{' '}
                              {p.moderationReason || 'Vi phạm quy định'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 justify-end flex-wrap w-full md:w-auto">
                          <button
                            onClick={() => handlePreviewProduct(p.id)}
                            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl shadow-xs transition flex items-center gap-1.5"
                          >
                            <Eye className="w-3.5 h-3.5" /> Xem trước bài viết
                          </button>
                          <button
                            onClick={() =>
                              handleModerateProduct(p.id, 'approved')
                            }
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-xs transition"
                          >
                            ✅ Khôi phục hiển thị
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Users Management Tab */
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  👥 Danh sách tài khoản sinh viên & Quản trị viên
                </h3>
                <button
                  onClick={fetchUsers}
                  className="px-3 py-1.5 bg-slate-200 dark:bg-slate-800 text-xs rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-300 transition"
                >
                  Làm mới danh sách
                </button>
              </div>

              {users.length === 0 ? (
                <div className="text-center py-16 text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                  Không có tài khoản nào trong hệ thống.
                </div>
              ) : (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs md:text-sm">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                          <th className="p-4">Họ tên & Email</th>
                          <th className="p-4">MSSV / Trường</th>
                          <th className="p-4">Xác thực thẻ</th>
                          <th className="p-4">Vai trò</th>
                          <th className="p-4">Trạng thái khóa</th>
                          <th className="p-4 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                        {users.map((u) => (
                          <tr key={u.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                            <td className="p-4">
                              <div className="font-bold text-slate-900 dark:text-white">
                                {u.fullName}
                              </div>
                              <div className="text-xs text-slate-500">
                                {u.email}
                              </div>
                            </td>
                            <td className="p-4">
                              <div className="font-medium">{u.studentId || 'Chưa cập nhật'}</div>
                              <div className="text-xs text-slate-500">{u.university || 'TNU'}</div>
                            </td>
                            <td className="p-4">
                              {u.isVerified ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                  ✓ Đã xác thực
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                  Chưa xác thực
                                </span>
                              )}
                            </td>
                            <td className="p-4">
                              <span
                                className={`px-2.5 py-1 rounded-md text-xs font-bold ${
                                  u.role === 'admin'
                                    ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/50 dark:text-purple-300'
                                    : 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
                                }`}
                              >
                                {u.role === 'admin' ? 'Quản trị viên' : 'Sinh viên'}
                              </span>
                            </td>
                            <td className="p-4">
                              {u.isBanned ? (
                                <div>
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300">
                                    🔒 Đã khóa đăng tin
                                  </span>
                                  {u.banReason && (
                                    <div className="text-xs text-red-600 dark:text-red-400 mt-1 max-w-xs">
                                      Lý do: {u.banReason}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                  Hoạt động bình thường
                                </span>
                              )}
                            </td>
                            <td className="p-4 text-right">
                              {u.role !== 'admin' && (
                                u.isBanned ? (
                                  <button
                                    onClick={() => handleToggleUserBan(u)}
                                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-xs transition"
                                  >
                                    🔓 Mở khóa
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => setBanModalUser(u)}
                                    className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl text-xs transition"
                                  >
                                    🔒 Khóa đăng tin
                                  </button>
                                )
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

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
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 font-medium rounded-xl text-sm transition"
          >
            Đóng
          </button>
        </div>
      </div>

      {/* Ban Reason Input Modal */}
      {banModalUser && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md p-6 border border-slate-200 dark:border-slate-800 space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Ban className="w-5 h-5 text-red-600" /> Khóa quyền đăng tin của tài khoản
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Bạn đang khóa tài khoản của <span className="font-semibold text-slate-800 dark:text-slate-200">{banModalUser.fullName}</span> ({banModalUser.email}). Vui lòng nhập lý do khóa bắt buộc:
            </p>
            <textarea
              rows={3}
              placeholder="Nhập lý do vi phạm (ví dụ: Đăng bán hàng cấm, lừa đảo sinh viên...)"
              value={banReasonInput}
              onChange={(e) => setBanReasonInput(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500"
            />
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => {
                  setBanModalUser(null);
                  setBanReasonInput('');
                }}
                className="px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold rounded-xl text-xs transition"
              >
                Hủy
              </button>
              <button
                onClick={() => handleToggleUserBan(banModalUser)}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl text-xs transition shadow-sm"
              >
                Xác nhận Khóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Preview Sub-Modal */}
      {previewProductId && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Eye className="w-5 h-5 text-blue-600" /> Xem trước bài viết chi tiết
              </h3>
              <button
                onClick={() => {
                  setPreviewProductId(null);
                  setPreviewProduct(null);
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {loadingPreview ? (
                <div className="flex justify-center items-center py-16 text-slate-400">
                  Đang tải chi tiết bài viết...
                </div>
              ) : previewProduct ? (
                <div className="space-y-4">
                  {/* Images */}
                  {previewProduct.images && previewProduct.images.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {previewProduct.images.map((img: string, idx: number) => (
                        <img
                          key={idx}
                          src={img}
                          alt={`Product image ${idx + 1}`}
                          className="w-full h-32 object-cover rounded-xl border border-slate-200 dark:border-slate-800"
                        />
                      ))}
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-1 text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 rounded-lg">
                        {previewProduct.category}
                      </span>
                      <span className="px-2.5 py-1 text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 rounded-lg">
                        {previewProduct.condition}
                      </span>
                      <span className="text-xs text-slate-500">
                        Đăng ngày: {new Date(previewProduct.createdAt).toLocaleString('vi-VN')}
                      </span>
                    </div>

                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                      {previewProduct.title}
                    </h2>

                    <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                      {Number(previewProduct.price).toLocaleString('vi-VN')} đ
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl text-sm">
                    <div>
                      <span className="text-xs text-slate-500 block">Trường / Campus:</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {previewProduct.university || previewProduct.campus || 'TNU'}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500 block">Khu vực:</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {previewProduct.area || previewProduct.location || 'Toàn tỉnh'}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500 block">Người bán:</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {previewProduct.sellerName}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500 block">Số điện thoại / Zalo:</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {previewProduct.sellerPhone || 'Chưa cung cấp'}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                      Mô tả chi tiết sản phẩm
                    </h4>
                    <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl text-slate-700 dark:text-slate-300 text-sm whitespace-pre-line">
                      {previewProduct.description || 'Không có mô tả chi tiết.'}
                    </div>
                  </div>

                  {previewProduct.moderationReason && (
                    <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-xl text-xs text-red-700 dark:text-red-300">
                      <span className="font-semibold block mb-1">⚠️ Lý do AI/QTV gắn cờ / ẩn tin:</span>
                      {previewProduct.moderationReason}
                    </div>
                  )}

                  {previewProduct.appealReason && (
                    <div className="p-4 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/50 rounded-xl text-xs text-blue-800 dark:text-blue-200">
                      <span className="font-semibold block mb-1">💬 Nội dung giải trình kháng cáo của sinh viên:</span>
                      {previewProduct.appealReason}
                      {previewProduct.appealNote && (
                        <div className="mt-2 pt-2 border-t border-blue-200 dark:border-blue-900 font-medium">
                          Phản hồi của QTV: {previewProduct.appealNote}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-16 text-slate-400">
                  Không tìm thấy thông tin bài viết.
                </div>
              )}
            </div>

            <div className="flex items-center justify-end px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
              <button
                onClick={() => {
                  setPreviewProductId(null);
                  setPreviewProduct(null);
                }}
                className="px-5 py-2.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 font-medium rounded-xl text-sm transition"
              >
                Đóng xem trước
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
