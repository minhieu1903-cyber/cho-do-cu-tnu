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
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/70">
          <CheckCircle2 className="w-3 h-3" strokeWidth={1.75} />
          Đã duyệt
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200/70">
          <XCircle className="w-3 h-3" strokeWidth={1.75} />
          Từ chối
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200/70">
        <Clock className="w-3 h-3" strokeWidth={1.75} />
        Chờ duyệt
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Filter pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100/80 border border-slate-200/70">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value || 'all'}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                statusFilter === f.value
                  ? 'bg-white text-emerald-700 shadow-xs font-semibold border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900 border border-transparent'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500">
          Tổng: <strong className="font-semibold text-slate-900 tabular-nums">{items.length}</strong> hồ sơ
        </span>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200/80 text-rose-700 rounded-xl text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-14 gap-2 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" strokeWidth={1.75} />
          <span className="text-xs font-medium">Đang tải danh sách hồ sơ xác thực thẻ SV...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-slate-50/60 border border-slate-200/80 rounded-xl p-12 text-center space-y-2">
          <IdCard className="w-8 h-8 text-slate-400 mx-auto" strokeWidth={1.75} />
          <p className="text-sm font-semibold text-slate-900">
            Chưa có hồ sơ xác thực nào
          </p>
          <p className="text-xs text-slate-500">
            Các yêu cầu xác thực thẻ sinh viên sẽ hiển thị tại đây khi sinh viên gửi ảnh lên hệ thống.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const imageUrl = item.cardImageUrl || item.signedUrl;
            const displayName = item.user?.fullName || item.ocrResult?.fullName || 'Sinh viên TNU';
            const displayStudentId = item.studentId || item.ocrResult?.studentId || item.user?.studentId || 'Chưa rõ';
            const displayUniversity = item.university || item.ocrResult?.university || item.user?.university || 'Chưa rõ';
            const isBusy = processingId === item.id;

            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200/80 rounded-xl p-4 flex flex-col lg:flex-row gap-4"
              >
                {/* Card thumbnail */}
                <div className="w-full lg:w-52 shrink-0">
                  {imageUrl ? (
                    <button
                      type="button"
                      onClick={() =>
                        setZoomImage({ url: imageUrl, title: `Thẻ SV — ${displayName}` })
                      }
                      className="relative group w-full aspect-[16/10] rounded-lg overflow-hidden border border-slate-200/80 bg-slate-50 block"
                    >
                      <img
                        src={imageUrl}
                        alt={`Thẻ SV ${displayName}`}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute inset-0 bg-slate-900/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white text-xs font-medium">
                        <ZoomIn className="w-4 h-4" strokeWidth={1.75} />
                        Phóng to ảnh thẻ
                      </span>
                    </button>
                  ) : (
                    <div className="w-full aspect-[16/10] rounded-lg border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-slate-400 text-xs gap-1">
                      <IdCard className="w-5 h-5" strokeWidth={1.75} />
                      <span>Không có link ảnh</span>
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-semibold text-slate-900 text-sm inline-flex items-center gap-1.5">
                        <User className="w-4 h-4 text-slate-400" strokeWidth={1.75} />
                        <span>{displayName}</span>
                      </h4>
                      {renderStatusBadge(item.status)}
                      {item.user?.isVerified && (
                        <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-md">
                          Đã có tích xanh
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-400 tabular-nums">
                      {new Date(item.createdAt).toLocaleString('vi-VN')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200/60">
                    <div>
                      <span className="text-slate-500 block text-[11px]">Email</span>
                      <span className="font-medium text-slate-900 break-all mt-0.5 block">
                        {item.user?.email || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">MSSV</span>
                      <span className="font-semibold text-slate-900 tabular-nums mt-0.5 block">
                        {displayStudentId}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 text-[11px] inline-flex items-center gap-1">
                        <GraduationCap className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Trường
                      </span>
                      <span className="font-medium text-slate-900 mt-0.5 block">
                        {displayUniversity}
                      </span>
                    </div>
                  </div>

                  {/* OCR summary */}
                  {item.ocrResult && (
                    <div
                      className={`text-xs border-l-2 bg-slate-50 px-3 py-2 rounded-r-lg space-y-0.5 ${
                        item.ocrResult.isValidStudentCard
                          ? 'border-emerald-400'
                          : 'border-amber-400'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-medium text-slate-900">
                        <Sparkles
                          className={`w-3.5 h-3.5 shrink-0 ${
                            item.ocrResult.isValidStudentCard
                              ? 'text-emerald-600'
                              : 'text-amber-500'
                          }`}
                          strokeWidth={1.75}
                        />
                        <span>
                          Kết quả AI OCR:{' '}
                          {item.ocrResult.isValidStudentCard ? 'Hợp lệ' : 'Cần QTV kiểm tra'}
                        </span>
                      </div>
                      {item.ocrResult.reason && (
                        <p className="text-slate-600 leading-relaxed">{item.ocrResult.reason}</p>
                      )}
                    </div>
                  )}

                  {item.adminNote && (
                    <div className="text-xs border-l-2 border-slate-300 bg-slate-50 rounded-r-lg px-3 py-2 text-slate-700">
                      <span className="font-medium text-slate-900">Ghi chú QTV: </span>
                      {item.adminNote}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    {imageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setZoomImage({ url: imageUrl, title: `Thẻ SV — ${displayName}` })
                        }
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition inline-flex items-center gap-1.5"
                      >
                        <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Xem ảnh gốc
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
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 transition inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Từ chối
                      </button>
                    )}

                    {item.status !== 'approved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleReview(item, 'approved')}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white transition inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                        )}
                        Duyệt cấp tích xanh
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
          className="fixed inset-0 z-70 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl border border-slate-200"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/80">
              <span className="font-semibold text-sm text-slate-900">{zoomImage.title}</span>
              <button
                type="button"
                onClick={() => setZoomImage(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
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
        <div className="fixed inset-0 z-70 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4">
            <h4 className="font-semibold text-base text-slate-900 flex items-center gap-2">
              <XCircle className="w-4 h-4 text-rose-600" strokeWidth={1.75} />
              Từ chối hồ sơ xác thực thẻ SV
            </h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Hồ sơ của{' '}
              <strong className="font-semibold text-slate-900">
                {rejectTarget.user?.fullName || rejectTarget.user?.email}
              </strong>
              . Vui lòng nhập lý do từ chối:
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Ví dụ: Ảnh thẻ bị mờ không đọc được MSSV, thẻ hết hạn..."
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-rose-400"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectReason('');
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-medium bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 transition"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={processingId === rejectTarget.id}
                onClick={() => handleReview(rejectTarget, 'rejected', rejectReason)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium bg-rose-600 hover:bg-rose-700 text-white transition disabled:opacity-50"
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
