import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Camera,
  Loader2,
  AlertCircle,
  Check,
  Phone,
  User as UserIcon,
  Building,
  MapPin,
  ShoppingBag,
  Star,
  Award,
  Clock,
  IdCard,
} from 'lucide-react';
import type { CampusItem, UserReviewsResponse } from '../types';
import { API_URL } from '../config';
import { DEFAULT_META_CAMPUSES } from '../constants/tnu';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  onUpdateSuccess: (updatedUser: any) => void;
  onOpenVerify: () => void;
  onOpenMyListings: () => void;
  onOpenAdmin?: () => void;
  campuses?: CampusItem[];
}

const compressAvatar = (file: File, maxSize = 512): Promise<File> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Trình duyệt không hỗ trợ xử lý ảnh.'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Không thể nén ảnh đại diện.'));
            return;
          }
          resolve(new File([blob], 'avatar.jpg', { type: 'image/jpeg' }));
        },
        'image/jpeg',
        0.85,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Tệp vừa chọn không phải định dạng ảnh hợp lệ.'));
    };
    img.src = objectUrl;
  });

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  user,
  onUpdateSuccess,
  onOpenVerify,
  onOpenMyListings,
  onOpenAdmin,
  campuses = DEFAULT_META_CAMPUSES,
}) => {
  const isAdmin = user?.role === 'admin';
  const universityOptions = campuses
    .filter((c) => c.type === 'university' && c.isActive !== false)
    .map((c) => c.name);
  const resolvedUniversities =
    universityOptions.length > 0
      ? universityOptions
      : DEFAULT_META_CAMPUSES.filter((c) => c.type === 'university').map((c) => c.name);
  const areaOptions = campuses
    .filter((c) => c.type === 'area' && c.isActive !== false)
    .map((c) => c.name);
  const resolvedAreas =
    areaOptions.length > 0
      ? areaOptions
      : DEFAULT_META_CAMPUSES.filter((c) => c.type === 'area').map((c) => c.name);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [university, setUniversity] = useState('');
  const [area, setArea] = useState('');

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [reviewsData, setReviewsData] = useState<UserReviewsResponse | null>(null);
  const [loadingReviews, setLoadingReviews] = useState(false);

  useEffect(() => {
    if (user && isOpen) {
      setFullName(user.fullName || '');
      setPhone(user.phone || '');

      const matchedUniversity = resolvedUniversities.find(
        (name) =>
          name === user.university ||
          (user.university &&
            (name.toLowerCase().includes(user.university.toLowerCase()) ||
              user.university.toLowerCase().includes(name.toLowerCase()))),
      );
      setUniversity(matchedUniversity || user.university || '');

      setArea(user.area || '');
      setAvatarFile(null);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setError(null);
      setSuccessMessage(null);
    }
  }, [user, isOpen]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Fetch user's reputation & received reviews (students only)
  useEffect(() => {
    if (!isOpen || !user?.id || isAdmin) {
      setReviewsData(null);
      return;
    }
    let cancelled = false;
    setLoadingReviews(true);
    fetch(`${API_URL}/api/reviews/user/${user.id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: UserReviewsResponse | null) => {
        if (!cancelled) {
          setReviewsData(data);
        }
      })
      .catch(() => {
        if (!cancelled) setReviewsData(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingReviews(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, user?.id, isAdmin]);

  if (!isOpen || !user) return null;

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    e.target.value = '';
    if (!selectedFile) return;

    setError(null);
    setCompressing(true);
    try {
      const compressedFile = await compressAvatar(selectedFile, 512);
      const nextPreviewUrl = URL.createObjectURL(compressedFile);
      setAvatarFile(compressedFile);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextPreviewUrl;
      });
    } catch (err: any) {
      setError(err.message || 'Không thể xử lý ảnh đại diện vừa chọn.');
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const token = localStorage.getItem('tnu_access_token');
      const formData = new FormData();
      formData.append('fullName', fullName);
      formData.append('phone', phone);
      formData.append('university', university);
      formData.append('area', area);
      if (avatarFile) {
        formData.append('avatar', avatarFile);
      }

      const response = await fetch(`${API_URL}/api/auth/profile`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || `Không thể cập nhật hồ sơ (${response.status})`);
      }

      setSuccessMessage('Cập nhật hồ sơ thành công');
      setAvatarFile(null);
      onUpdateSuccess(data);

      setTimeout(() => {
        setSuccessMessage(null);
      }, 3000);
    } catch (err: any) {
      setError(err.message || 'Lỗi kết nối khi cập nhật hồ sơ.');
    } finally {
      setLoading(false);
    }
  };

  const initialLetter = fullName?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || 'U';
  const verificationStatus: 'approved' | 'pending' | 'rejected' | 'none' = user.isVerified
    ? 'approved'
    : user.verificationStatus === 'pending' ||
        user.verificationStatus === 'rejected' ||
        user.verificationStatus === 'approved'
      ? user.verificationStatus
      : user.studentCardPath
        ? 'pending'
        : 'none';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 relative max-h-[90vh] overflow-y-auto scrollbar-thin">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
        >
          <X className="w-4 h-4" strokeWidth={1.75} />
        </button>

        {/* Header: Avatar, Name, Email, Verification */}
        <div className="flex flex-col sm:flex-row items-center gap-4 pb-5 border-b border-slate-200/80 mb-5 pr-8">
          <div className="relative group shrink-0">
            <div className="w-18 h-18 rounded-full overflow-hidden border border-emerald-200 bg-emerald-50 flex items-center justify-center text-emerald-700 text-2xl font-bold">
              {compressing ? (
                <Loader2 className="w-6 h-6 animate-spin text-emerald-600" strokeWidth={1.75} />
              ) : previewUrl ? (
                <img src={previewUrl} alt="Avatar preview" className="w-full h-full object-cover" />
              ) : user.avatarUrl ? (
                <img src={user.avatarUrl} alt="User avatar" className="w-full h-full object-cover" />
              ) : (
                <span>{initialLetter}</span>
              )}
            </div>
            <label
              className="absolute inset-0 bg-slate-900/45 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-white"
              title="Đổi ảnh đại diện"
            >
              <Camera className="w-5 h-5" strokeWidth={1.75} />
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex-1 text-center sm:text-left space-y-1 min-w-0">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h2 className="text-lg font-semibold text-slate-900 truncate">{fullName || user.email}</h2>
              {isAdmin ? (
                <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-800 border border-amber-200/80 text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-600" strokeWidth={1.75} />
                  <span>Quản trị viên hệ thống</span>
                </span>
              ) : verificationStatus === 'approved' ? (
                <span
                  className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-medium px-2.5 py-0.5 rounded-full"
                  title="Đã xác thực thẻ sinh viên"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" strokeWidth={1.75} />
                  <span>Đã xác thực {user.studentId ? `(MSSV: ${user.studentId})` : ''}</span>
                </span>
              ) : verificationStatus === 'pending' ? (
                <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 border border-amber-200/80 text-[11px] font-medium px-2.5 py-0.5 rounded-full">
                  <Clock className="w-3.5 h-3.5 text-amber-600" strokeWidth={1.75} />
                  <span>Đang chờ duyệt thẻ SV</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-medium px-2.5 py-0.5 rounded-full">
                  <ShieldAlert className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.75} />
                  <span>Chưa xác thực</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">{user.email} (Email đăng nhập - Không đổi)</p>
          </div>
        </div>

        {/* Student Card Verification Block (Students only) */}
        {!isAdmin && (
          <div
            className={`mb-5 rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              verificationStatus === 'approved'
                ? 'bg-emerald-50/70 border-emerald-200/80'
                : verificationStatus === 'pending'
                  ? 'bg-amber-50/70 border-amber-200/80'
                  : verificationStatus === 'rejected'
                    ? 'bg-rose-50/70 border-rose-200/80'
                    : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                  verificationStatus === 'approved'
                    ? 'bg-white text-emerald-600 border-emerald-200'
                    : verificationStatus === 'pending'
                      ? 'bg-white text-amber-600 border-amber-200'
                      : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                <IdCard className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xs font-bold text-slate-900">Xác thực thẻ sinh viên TNU</h3>
                  {verificationStatus === 'approved' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" strokeWidth={2} />
                      Đã xác thực tích xanh
                    </span>
                  )}
                  {verificationStatus === 'pending' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-full">
                      <Clock className="w-3 h-3" strokeWidth={2} />
                      Đang chờ duyệt
                    </span>
                  )}
                  {verificationStatus === 'rejected' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-100/80 px-2 py-0.5 rounded-full">
                      <ShieldAlert className="w-3 h-3" strokeWidth={2} />
                      Bị từ chối
                    </span>
                  )}
                  {verificationStatus === 'none' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 bg-slate-200/70 px-2 py-0.5 rounded-full">
                      <ShieldAlert className="w-3 h-3" strokeWidth={2} />
                      Chưa xác thực
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {verificationStatus === 'approved'
                    ? `Tài khoản đã được cấp tích xanh sinh viên TNU${user.studentId ? ` (MSSV: ${user.studentId})` : ''}, giúp tăng độ tin cậy khi mua bán.`
                    : verificationStatus === 'pending'
                      ? 'Ảnh thẻ sinh viên của bạn đã được lưu an toàn và đang chờ Quản trị viên kiểm duyệt. Tích xanh sẽ tự động hiển thị sau khi duyệt.'
                      : verificationStatus === 'rejected'
                        ? 'Hồ sơ xác thực trước đó chưa đạt yêu cầu. Vui lòng kiểm tra lý do bên dưới và tải lại ảnh thẻ sinh viên rõ nét.'
                        : 'Tải lên ảnh thẻ sinh viên TNU để nhận tích xanh uy tín khi đăng tin và trao đổi cùng cộng đồng sinh viên.'}
                </p>
                {verificationStatus === 'rejected' && user.verificationNote && (
                  <p className="mt-1.5 text-[11px] text-rose-800 bg-white/90 border border-rose-200 rounded-lg px-2.5 py-1.5 leading-snug">
                    <span className="font-semibold">Lý do từ chối:</span> {user.verificationNote}
                  </p>
                )}
              </div>
            </div>

            {verificationStatus !== 'approved' && (
              <button
                type="button"
                onClick={onOpenVerify}
                className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
              >
                <IdCard className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>
                  {verificationStatus === 'pending'
                    ? 'Nộp lại ảnh khác'
                    : verificationStatus === 'rejected'
                      ? 'Gửi lại thẻ SV'
                      : 'Xác thực thẻ SV'}
                </span>
              </button>
            )}
          </div>
        )}

        {/* Success / Error Messages */}
        {successMessage && (
          <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-xs flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
            <span>{error}</span>
          </div>
        )}

        {/* Edit Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Họ và tên
              </label>
              <div className="relative">
                <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Văn A"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:outline-none transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Số điện thoại / Zalo liên hệ
              </label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ví dụ: 0912345678"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:outline-none transition-all"
                />
              </div>
            </div>
          </div>

          {isAdmin ? (
            <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-4 space-y-1.5 text-xs text-amber-900">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" strokeWidth={1.75} />
                <span>Thông tin vai trò Quản trị viên</span>
              </div>
              <p className="text-amber-800/90 leading-relaxed">
                Tài khoản này dành riêng cho công tác kiểm duyệt tin đăng, xử lý báo cáo vi phạm, duyệt thẻ sinh viên và theo dõi thống kê hệ thống Chợ Đồ Cũ TNU. Các chức năng mua bán, đăng tin và đánh giá sinh viên được tách biệt theo chuẩn phân quyền RBAC.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Trường Đại học thành viên TNU
                </label>
                <div className="relative">
                  <Building className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <select
                    value={university}
                    onChange={(e) => setUniversity(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:outline-none transition-all appearance-none cursor-pointer"
                  >
                    <option value="">-- Chọn trường đại học / đơn vị --</option>
                    {university && !resolvedUniversities.includes(university) && (
                      <option value={university}>{university}</option>
                    )}
                    {resolvedUniversities.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Khu vực trọ / KTX sinh sống
                </label>
                <div className="relative">
                  <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="Ví dụ: Z115, Tân Thịnh hoặc KTX ĐH Thái Nguyên"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:outline-none transition-all"
                  />
                </div>

                {/* Quick area suggestions */}
                <div className="pt-2">
                  <span className="text-[11px] font-semibold text-slate-500 block mb-1.5">
                    Gợi ý khu vực phổ biến TNU:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {resolvedAreas.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setArea(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 rounded-lg text-xs font-medium border border-slate-200/80 hover:border-emerald-200 transition-colors"
                      >
                        <MapPin className="w-3 h-3 text-slate-400" strokeWidth={1.75} />
                        <span>{item}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-200">
            {isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdmin?.();
                }}
                className="w-full sm:w-auto px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4 text-amber-600" />
                <span>Mở Bảng Quản trị</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMyListings();
                }}
                className="w-full sm:w-auto px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2"
              >
                <ShoppingBag className="w-4 h-4 text-emerald-600" />
                <span>Xem tin tôi đã đăng</span>
              </button>
            )}

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold transition-colors"
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={loading || compressing}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Lưu thay đổi</span>
              </button>
            </div>
          </div>
        </form>

        {/* Reputation & Received Reviews */}
        {!isAdmin && (
        <div className="mt-6 pt-6 border-t border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
                <Award className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Uy tín &amp; Đánh giá nhận được
                </h3>
                <p className="text-[11px] text-slate-500">
                  Tổng hợp từ các giao dịch đã hoàn tất trên Chợ Đồ Cũ TNU
                </p>
              </div>
            </div>

            {reviewsData && (
              <div className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl self-start sm:self-auto">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                <span className="text-sm font-extrabold text-amber-900">
                  {reviewsData.totalReviews > 0 ? reviewsData.avgRating.toFixed(1) : '0.0'}
                </span>
                <span className="text-xs text-amber-700 font-medium">
                  ({reviewsData.totalReviews} lượt đánh giá)
                </span>
              </div>
            )}
          </div>

          {loadingReviews ? (
            <div className="flex items-center justify-center py-6 gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              <span>Đang tải danh sách đánh giá...</span>
            </div>
          ) : !reviewsData || reviewsData.reviews.length === 0 ? (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 text-center text-xs text-slate-500 italic">
              Bạn chưa nhận được đánh giá nào. Hãy chốt giao dịch với người mua trong khung chat hoặc mục Tin của tôi để tích lũy uy tín!
            </div>
          ) : (
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {reviewsData.reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {rev.reviewer?.fullName || 'Sinh viên TNU'}
                      </span>
                      {rev.reviewer?.isVerified && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      )}
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= rev.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  {(rev.productTitle || rev.product?.title) && (
                    <p className="text-[11px] font-semibold text-emerald-700 truncate">
                      Sản phẩm: {rev.productTitle || rev.product?.title}
                    </p>
                  )}
                  {rev.comment && (
                    <p className="text-xs text-slate-700 leading-relaxed">{rev.comment}</p>
                  )}
                  <p className="text-[10px] text-slate-400">
                    {new Date(rev.createdAt).toLocaleDateString('vi-VN')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
        )}
      </div>
    </div>
  );
};