import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  ShieldAlert,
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
} from 'lucide-react';
import type { UserReviewsResponse } from '../types';
import { API_URL } from '../config';
import { TNU_CAMPUSES, TNU_AREAS } from '../constants/tnu';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  onUpdateSuccess: (updatedUser: any) => void;
  onOpenVerify: () => void;
  onOpenMyListings: () => void;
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
}) => {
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

      const matchedCampus = TNU_CAMPUSES.find(
        (c) =>
          c.label === user.university ||
          (user.university &&
            (user.university.toUpperCase().includes(c.code) ||
              c.label.toLowerCase().includes(user.university.toLowerCase()))),
      );
      setUniversity(matchedCampus ? matchedCampus.label : user.university || '');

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

  // Fetch user's reputation & received reviews
  useEffect(() => {
    if (!isOpen || !user?.id) {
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
  }, [isOpen, user?.id]);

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

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 animate-in fade-in zoom-in duration-200 relative max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header: Avatar, Name, Email, Verification */}
        <div className="flex flex-col sm:flex-row items-center gap-4 pb-6 border-b border-slate-200 mb-6">
          <div className="relative group">
            <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-emerald-500 shadow-md bg-emerald-50 flex items-center justify-center text-emerald-700 text-2xl font-bold">
              {compressing ? (
                <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
              ) : previewUrl ? (
                <img src={previewUrl} alt="Avatar preview" className="w-full h-full object-cover" />
              ) : user.avatarUrl ? (
                <img src={user.avatarUrl} alt="User avatar" className="w-full h-full object-cover" />
              ) : (
                <span>{initialLetter}</span>
              )}
            </div>
            <label
              className="absolute inset-0 bg-slate-900/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-white"
              title="Đổi ảnh đại diện"
            >
              <Camera className="w-6 h-6" />
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex-1 text-center sm:text-left space-y-1">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h2 className="text-xl font-bold text-slate-900">{fullName || user.email}</h2>
              {user.isVerified ? (
                <span
                  className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-xs font-bold px-2.5 py-0.5 rounded-full"
                  title="Đã xác thực thẻ sinh viên"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Đã xác thực {user.studentId ? `(MSSV: ${user.studentId})` : ''}</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={onOpenVerify}
                  className="inline-flex items-center gap-1 bg-amber-100 hover:bg-amber-200 text-amber-800 text-xs font-bold px-2.5 py-1 rounded-full transition-colors"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Xác thực thẻ SV ngay</span>
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500">{user.email} (Email đăng nhập - Không đổi)</p>
          </div>
        </div>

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
                {TNU_CAMPUSES.map((c) => (
                  <option key={c.code} value={c.label}>
                    {c.label}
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
                {TNU_AREAS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setArea(item)}
                    className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-lg text-xs font-medium border border-emerald-200 transition-colors"
                  >
                    📍 {item}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-200">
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
      </div>
    </div>
  );
};