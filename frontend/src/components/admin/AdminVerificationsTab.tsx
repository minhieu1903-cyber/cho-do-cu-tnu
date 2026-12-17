import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  ZoomIn,
  X,
  Loader2,
  AlertCircle,
  IdCard,
  User,
  GraduationCap,
  Sparkles,
} from 'lucide-react';
import { API_URL } from '../../config';
import type { StudentVerificationItem, VerificationStatus } from '../../types';

interface AdminVerificationsTabProps {
  refreshKey: number;
  onUpdated?: () => void;
  onPendingCountChange?: (count: number) => void;
}

const STATUS_FILTERS: { value: '' | VerificationStatus; label: string }[] = [
  { value: '', label: 'Tất cả' },
  { value: 'pending', label: 'Chờ duyệt' },
  { value: 'approved', label: 'Đã duyệt' },
  { value: 'rejected', label: 'Đã từ chối' },
];

export const AdminVerificationsTab: React.FC<AdminVerificationsTabProps> = ({
  refreshKey,
  onUpdated,
  onPendingCountChange,
}) => {
  const [items, setItems] = useState<StudentVerificationItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<'' | VerificationStatus>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [zoomImage, setZoomImage] = useState<{ url: string; title: string } | null>(null);
  const [rejectTarget, setRejectTarget] = useState<StudentVerificationItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const getToken = () =>
    localStorage.getItem('tnu_access_token') || localStorage.getItem('access_token');

  const fetchVerifications = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const token = getToken();
      const query = statusFilter ? `?status=${statusFilter}` : '';
      const res = await fetch(`${API_URL}/api/auth/admin/verifications${query}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.message || 'Không thể tải danh sách hồ sơ xác thực thẻ SV');
      }
      const data: StudentVerificationItem[] = await res.json();
      setItems(Array.isArray(data) ? data : []);
      if (!statusFilter && onPendingCountChange) {
        onPendingCountChange(
          (Array.isArray(data) ? data : []).filter((v) => v.status === 'pending').length,
        );
      }
    } catch (err: any) {
      setError(err?.message || 'Lỗi kết nối máy chủ');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, onPendingCountChange]);

  useEffect(() => {
    fetchVerifications();
  }, [fetchVerifications, refreshKey]);

  const handleReview = async (
    item: StudentVerificationItem,
    status: 'approved' | 'rejected',
    adminNote?: string,
  ) => {
    if (status === 'rejected' && (!adminNote || !adminNote.trim())) {
      alert('Vui lòng nhập lý do từ chối hồ sơ xác thực.');
      return;
    }

    try {
      setProcessingId(item.id);
      const token = getToken();
      const res = await fetch(`${API_URL}/api/auth/admin/verifications/${item.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status,
          adminNote: adminNote?.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.message || 'Không thể cập nhật trạng thái hồ sơ');
      }

      setRejectTarget(null);
      setRejectReason('');
      await fetchVerifications();
      if (onUpdated) onUpdated();
    } catch (err: any) {
      alert(err?.message || 'Có lỗi xảy ra khi xử lý hồ sơ');
    } finally {
      setProcessingId(null);
    }
  };

  const renderStatusBadge = (status: VerificationStatus) => {
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Đã duyệt
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-200">
          <XCircle className="w-3.5 h-3.5" />
          Từ chối
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
        <Clock className="w-3.5 h-3.5" />
        Chờ duyệt
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Filter pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value || 'all'}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                statusFilter === f.value
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
          Tổng: <strong className="text-slate-800 dark:text-slate-200">{items.length}</strong> hồ sơ
        </span>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-14 gap-2 text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
          <span className="text-xs font-medium">Đang tải danh sách hồ sơ xác thực thẻ SV...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-2">
          <IdCard className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Chưa có hồ sơ xác thực nào
          </p>
          <p className="text-xs text-slate-500">
            Các yêu cầu xác thực thẻ sinh viên sẽ hiển thị tại đây khi sinh viên gửi ảnh lên hệ thống.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {items.map((item) => {
            const imageUrl = item.cardImageUrl || item.signedUrl;
            const displayName = item.user?.fullName || item.ocrResult?.fullName || 'Sinh viên TNU';
            const displayStudentId = item.studentId || item.ocrResult?.studentId || item.user?.studentId || 'Chưa rõ';
            const displayUniversity = item.university || item.ocrResult?.university || item.user?.university || 'Chưa rõ';
            const isBusy = processingId === item.id;

            return (
              <div
                key={item.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row gap-4"
              >
                {/* Card thumbnail */}
                <div className="w-full lg:w-52 shrink-0">
                  {imageUrl ? (
                    <button
                      type="button"
                      onClick={() =>
                        setZoomImage({ url: imageUrl, title: `Thẻ SV — ${displayName}` })
                      }
                      className="relative group w-full aspect-[16/10] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 block"
                    >
                      <img
                        src={imageUrl}
                        alt={`Thẻ SV ${displayName}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white text-xs font-bold">
                        <ZoomIn className="w-4 h-4" />
                        Phóng to ảnh thẻ
                      </span>
                    </button>
                  ) : (
                    <div className="w-full aspect-[16/10] rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex flex-col items-center justify-center text-slate-400 text-xs gap-1">
                      <IdCard className="w-6 h-6" />
                      <span>Không có link ảnh</span>
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-1.5">
                        <User className="w-4 h-4 text-emerald-600" />
                        <span>{displayName}</span>
                      </h4>
                      {renderStatusBadge(item.status)}
                      {item.user?.isVerified && (
                        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                          Đã có tích xanh
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {new Date(item.createdAt).toLocaleString('vi-VN')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                    <div>
                      <span className="text-slate-400 block text-[11px]">Email</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 break-all">
                        {item.user?.email || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[11px]">MSSV</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {displayStudentId}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[11px] flex items-center gap-1">
                        <GraduationCap className="w-3 h-3" /> Trường
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {displayUniversity}
                      </span>
                    </div>
                  </div>

                  {/* OCR summary */}
                  {item.ocrResult && (
                    <div className="text-xs bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/50 rounded-xl p-3 space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-blue-900 dark:text-blue-200">
                        <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                        <span>
                          Kết quả AI OCR:{' '}
                          {item.ocrResult.isValidStudentCard ? 'Hợp lệ' : 'Cần QTV kiểm tra'}
                        </span>
                      </div>
                      {item.ocrResult.reason && (
                        <p className="text-slate-700 dark:text-slate-300 text-[11px]">
                          {item.ocrResult.reason}
                        </p>
                      )}
                    </div>
                  )}

                  {item.adminNote && (
                    <div className="text-xs bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2 text-slate-700 dark:text-slate-300">
                      <span className="font-bold">Ghi chú QTV:</span> {item.adminNote}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {imageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setZoomImage({ url: imageUrl, title: `Thẻ SV — ${displayName}` })
                        }
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1.5"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                        Xem ảnh gốc
                      </button>
                    )}

                    {item.status !== 'approved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleReview(item, 'approved')}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        Duyệt cấp tích xanh
                      </button>
                    )}

                    {item.status !== 'rejected' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setRejectTarget(item);
                          setRejectReason(item.adminNote || '');
                        }}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Từ chối
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Zoom Lightbox */}
      {zoomImage && (
        <div
          onClick={() => setZoomImage(null)}
          className="fixed inset-0 z-70 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl border border-slate-700"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <span className="font-bold text-sm text-slate-900 dark:text-white">
                {zoomImage.title}
              </span>
              <button
                type="button"
                onClick={() => setZoomImage(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-slate-950 flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={zoomImage.url}
                alt={zoomImage.title}
                className="max-w-full max-h-[70vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-70 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <h4 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <XCircle className="w-5 h-5 text-red-600" />
              Từ chối hồ sơ xác thực thẻ SV
            </h4>
            <p className="text-xs text-slate-500">
              Hồ sơ của{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {rejectTarget.user?.fullName || rejectTarget.user?.email}
              </strong>
              . Vui lòng nhập lý do từ chối:
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Ví dụ: Ảnh thẻ bị mờ không đọc được MSSV, thẻ hết hạn..."
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectReason('');
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={processingId === rejectTarget.id}
                onClick={() => handleReview(rejectTarget, 'rejected', rejectReason)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white disabled:opacity-50"
              >
                Xác nhận từ chối
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
