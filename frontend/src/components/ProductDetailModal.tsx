import React, { useState, useEffect } from 'react';
import type { Product } from '../types';
import {
  X,
  Heart,
  MapPin,
  CheckCircle,
  GraduationCap,
  Phone,
  Lock,
  MessageSquare,
  ShieldAlert,
  Calendar,
  Flag,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { API_URL } from '../config';
import { getProductStatusBadgeClass } from '../constants/tnu';

interface ProductDetailModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  isFavorite: boolean;
  onToggleFavorite: (product: Product, e: React.MouseEvent) => void;
  onOpenChatModal?: () => void;
  user?: any | null;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  isOpen,
  onClose,
  isFavorite,
  onToggleFavorite,
  user,
}) => {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportReason, setReportReason] = useState('Hàng cấm / Vi phạm quy chế TNU');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportSuccessMessage, setReportSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    setCurrentImageIndex(0);
    setAuthNotice(null);
    setShowReportForm(false);
    setReportDetails('');
    setReportError(null);
    setReportSuccessMessage(null);
  }, [product?.id, isOpen]);

  if (!isOpen || !product) return null;

  const fallbackImage = 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600';
  const images = Array.isArray(product.images) && product.images.length > 0 ? product.images : [fallbackImage];
  const safeImageIndex = currentImageIndex < images.length ? currentImageIndex : 0;
  const hasSellerPhone = Boolean(product.sellerPhone && product.sellerPhone.trim());
  const isSellerVerified = (product as any).isSellerVerified === true;

  const ownerId = (product as any).userId;
  const isOwner = Boolean(user && ownerId && user.id === ownerId);

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(price);
  };

  const formatCampus = (campus: string) => {
    if (!campus) return '';
    if (campus.startsWith('ĐH ')) return campus;
    if (campus.startsWith('ĐH')) return `ĐH ${campus.slice(2).trim()}`;
    return `ĐH ${campus}`;
  };

  const getDisplayPhone = (phone: string) => {
    const clean = phone.replace(/\s+/g, '');
    if (user || clean.length < 4) return phone;
    return `${clean.slice(0, -3)}***`;
  };

  const handleCopyPhone = () => {
    if (!product.sellerPhone) return;
    if (!user) {
      setAuthNotice('Đăng nhập tài khoản sinh viên TNU để xem SĐT và nhắn Zalo người bán.');
      return;
    }
    const cleanPhone = product.sellerPhone.replace(/\s+/g, '');
    navigator.clipboard.writeText(cleanPhone);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenZalo = () => {
    if (!hasSellerPhone) {
      return;
    }
    if (!user) {
      setAuthNotice('Đăng nhập tài khoản sinh viên TNU để xem SĐT và nhắn Zalo người bán.');
      return;
    }
    const cleanPhone = product.sellerPhone!.replace(/\s+/g, '');
    window.open(`https://zalo.me/${cleanPhone}`, '_blank');
  };

  const handleSubmitReport = async () => {
    setReportError(null);
    const token = localStorage.getItem('tnu_access_token');
    if (!token || !user) {
      setReportError('Vui lòng đăng nhập tài khoản sinh viên TNU để gửi báo cáo vi phạm.');
      return;
    }
    try {
      setReportSubmitting(true);
      const res = await fetch(`${API_URL}/api/products/${product.id}/report`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          reason: reportReason,
          details: reportDetails,
          reporterName: user?.fullName || 'Sinh viên TNU',
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Gửi báo cáo thất bại.');
      }
      setShowReportForm(false);
      setReportDetails('');
      setReportSuccessMessage('Đã gửi báo cáo tới Quản trị viên TNU');
      setTimeout(() => setReportSuccessMessage(null), 5000);
    } catch (err: any) {
      setReportError(err.message || 'Lỗi kết nối khi gửi báo cáo.');
    } finally {
      setReportSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl border border-slate-200 animate-in fade-in zoom-in duration-200">
        {/* Header bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full">
              {product.category}
            </span>
            <span className="text-xs text-slate-500 font-medium">Mã: {product.id}</span>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 max-h-[80vh] overflow-y-auto">
          {/* Left: Image */}
          <div className="space-y-4">
            <div className="space-y-2.5">
              <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 group">
                <img
                  src={images[safeImageIndex] || fallbackImage}
                  alt={`${product.title} - ảnh ${safeImageIndex + 1}`}
                  className="w-full h-full object-cover"
                />
                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentImageIndex((prev) => (prev - 1 + images.length) % images.length)
                      }
                      aria-label="Ảnh trước"
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-slate-900/60 hover:bg-slate-900/80 text-white shadow-md transition-colors"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrentImageIndex((prev) => (prev + 1) % images.length)}
                      aria-label="Ảnh tiếp theo"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-slate-900/60 hover:bg-slate-900/80 text-white shadow-md transition-colors"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                    <span className="absolute bottom-2.5 right-2.5 bg-slate-900/70 text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                      {safeImageIndex + 1}/{images.length}
                    </span>
                  </>
                )}
              </div>

              {images.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {images.map((imgUrl, idx) => (
                    <button
                      key={`${imgUrl}-${idx}`}
                      type="button"
                      onClick={() => setCurrentImageIndex(idx)}
                      className={`w-16 h-12 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                        idx === safeImageIndex
                          ? 'border-emerald-600 ring-2 ring-emerald-500/30 opacity-100'
                          : 'border-slate-200 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={imgUrl}
                        alt={`Thumbnail ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl flex items-start gap-3 text-xs text-amber-800">
              <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block mb-0.5">Lưu ý khi giao dịch sinh viên:</span>
                Nên hẹn gặp trực tiếp tại giảng đường, KTX hoặc quán nước đông người trong khu vực Đại học Thái Nguyên. Không chuyển khoản trước khi nhận hàng!
              </div>
            </div>
          </div>

          {/* Right: Info */}
          <div className="flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className={`text-2xl font-extrabold ${product.status === 'Đã bán' ? 'text-slate-400 line-through' : 'text-emerald-700'}`}>
                    {formatPrice(product.price)}
                  </span>
                  <span className={`text-xs font-bold px-3 py-1 rounded-lg border shrink-0 ${getProductStatusBadgeClass(product.status)}`}>
                    {product.status}
                  </span>
                </div>
                {product.status === 'Đã giữ chỗ' && (
                  <div className="mb-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
                    Sản phẩm hiện đang được người bán giữ chỗ cho khách hẹn trước.
                  </div>
                )}
                {product.status === 'Đã bán' && (
                  <div className="mb-2 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-300 text-slate-700 text-xs font-medium">
                    Sản phẩm này đã được bán.
                  </div>
                )}
                <h2 className="text-xl font-bold text-slate-900 leading-snug break-words">
                  {product.title}
                </h2>
              </div>

              {/* Specs */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block mb-0.5">Tình trạng</span>
                  <span className="font-semibold text-slate-800">{product.condition}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block mb-0.5">Ngày đăng</span>
                  <span className="font-semibold text-slate-800 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                    {new Date(product.createdAt).toLocaleDateString('vi-VN')}
                  </span>
                </div>
              </div>

              {/* Location & Campus */}
              <div className="space-y-2 text-xs text-slate-600 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                <div className="flex items-center gap-2 font-semibold text-emerald-900">
                  <GraduationCap className="w-4 h-4 text-emerald-600" />
                  <span>Cơ sở Đại học Thái Nguyên: {formatCampus(product.campus)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{product.location}</span>
                </div>
              </div>

              {/* Description */}
              <div>
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Mô tả chi tiết
                </h4>
                <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-100 break-words whitespace-pre-line">
                  {product.description}
                </p>
              </div>

              {/* Seller Card */}
              <div className="bg-emerald-50/60 border border-emerald-200/80 p-4 rounded-2xl flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                    <span>{product.sellerName}</span>
                    {isSellerVerified && (
                      <span title="Sinh viên TNU đã xác thực" className="inline-flex items-center">
                        <CheckCircle className="w-4 h-4 text-emerald-600" />
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-emerald-700 font-medium">
                    {isSellerVerified
                      ? 'Sinh viên TNU đã xác thực thẻ'
                      : 'Thành viên Chợ Đồ Cũ Đại học Thái Nguyên'}
                  </span>
                </div>
                {hasSellerPhone ? (
                  <div
                    onClick={handleCopyPhone}
                    className="flex items-center gap-1.5 bg-white px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-800 shadow-sm border border-emerald-200 cursor-pointer hover:bg-emerald-50 transition-all relative group shrink-0"
                    title={user ? 'Bấm để sao chép số điện thoại' : 'Đăng nhập để xem đầy đủ SĐT'}
                  >
                    {user ? (
                      <Phone className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-amber-600" />
                    )}
                    <span>{getDisplayPhone(product.sellerPhone!)}</span>
                    {copied ? (
                      <span className="absolute -top-8 right-0 bg-slate-900 text-white text-[10px] font-bold px-2 py-1 rounded shadow animate-in fade-in z-10 whitespace-nowrap">
                        Đã sao chép
                      </span>
                    ) : (
                      <span className="text-[10px] text-emerald-600 font-normal opacity-0 group-hover:opacity-100 transition-opacity">
                        {user ? '(Click sao chép)' : '(Đăng nhập để xem)'}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="text-xs text-slate-500 italic bg-white/80 px-3 py-1.5 rounded-xl border border-slate-200 shrink-0">
                    Người bán chưa cung cấp SĐT
                  </span>
                )}
              </div>

              {authNotice && (
                <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>{authNotice}</span>
                </div>
              )}

              {/* Report Section - Hidden if viewer is author */}
              {!isOwner && (
                <div className="pt-2 border-t border-slate-100">
                  {!showReportForm && !reportSuccessMessage && (
                    <button
                      onClick={() => {
                        setReportError(null);
                        setShowReportForm(true);
                      }}
                      className="text-xs text-slate-500 hover:text-red-600 flex items-center gap-1.5 transition-colors font-medium"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Báo cáo vi phạm sản phẩm này</span>
                    </button>
                  )}

                  {reportSuccessMessage && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2">
                      <span>✅</span>
                      <span>{reportSuccessMessage}</span>
                    </div>
                  )}

                  {showReportForm && (
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3 animate-in fade-in duration-150">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                          <Flag className="w-3.5 h-3.5 text-red-600" />
                          Báo cáo vi phạm tin đăng
                        </span>
                        <button
                          onClick={() => {
                            setShowReportForm(false);
                            setReportError(null);
                          }}
                          className="text-slate-400 hover:text-slate-600 text-xs font-bold"
                        >
                          ✕ Hủy
                        </button>
                      </div>

                      {reportError && (
                        <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                          <span>{reportError}</span>
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Lý do báo cáo
                        </label>
                        <select
                          value={reportReason}
                          onChange={(e) => setReportReason(e.target.value)}
                          className="w-full text-xs bg-white border border-slate-200 rounded-xl p-2.5 text-slate-800 focus:outline-none focus:border-emerald-500"
                        >
                          <option value="Hàng cấm / Vi phạm quy chế TNU">
                            Hàng cấm / Vi phạm quy chế TNU
                          </option>
                          <option value="Nghi ngờ lừa đảo / Giá ảo">
                            Nghi ngờ lừa đảo / Giá ảo
                          </option>
                          <option value="Sản phẩm đã bán nhưng chưa gỡ">
                            Sản phẩm đã bán nhưng chưa gỡ
                          </option>
                          <option value="Tin spam / Nội dung không phù hợp">
                            Tin spam / Nội dung không phù hợp
                          </option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Mô tả chi tiết (tùy chọn)
                        </label>
                        <textarea
                          value={reportDetails}
                          onChange={(e) => setReportDetails(e.target.value)}
                          placeholder="Cung cấp thêm thông tin cho quản trị viên..."
                          rows={2}
                          className="w-full text-xs bg-white border border-slate-200 rounded-xl p-2.5 text-slate-800 focus:outline-none focus:border-emerald-500 resize-none"
                        />
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          disabled={reportSubmitting}
                          onClick={handleSubmitReport}
                          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl shadow-xs transition disabled:opacity-50"
                        >
                          {reportSubmitting ? 'Đang gửi...' : 'Gửi báo cáo'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-3 pt-4 border-t border-slate-100">
              <button
                onClick={(e) => onToggleFavorite(product, e)}
                className={`p-3 rounded-xl border transition-colors flex items-center justify-center ${
                  isFavorite
                    ? 'bg-red-50 border-red-200 text-red-500'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
                title={isFavorite ? 'Bỏ yêu thích' : 'Lưu yêu thích'}
              >
                <Heart className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`} />
              </button>

              <button
                type="button"
                disabled={!hasSellerPhone}
                onClick={handleOpenZalo}
                className={`flex-1 font-bold py-3 px-6 rounded-xl flex items-center justify-center gap-2 transition-all ${
                  hasSellerPhone
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/30'
                    : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                }`}
              >
                <MessageSquare className="w-5 h-5" />
                <span>
                  {!hasSellerPhone
                    ? 'Người bán chưa cung cấp SĐT'
                    : user
                      ? 'Nhắn tin trực tiếp'
                      : 'Đăng nhập để liên hệ'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};