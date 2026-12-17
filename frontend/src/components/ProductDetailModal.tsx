import React, { useState, useEffect } from 'react';
import type {
  Product,
  ChatConversation,
  SellerRatingSummary,
  UserReviewsResponse,
  ProductReviewStatusResponse,
  ReviewItem,
} from '../types';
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
  Star,
  Loader2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Database,
} from 'lucide-react';
import { API_URL } from '../config';
import { getProductStatusBadgeClass } from '../constants/tnu';
import {
  formatVnd,
  getAiProviderBadge,
  normalizeAiPricingMetadata,
} from '../utils/aiPricing';

interface ProductDetailModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  isFavorite: boolean;
  onToggleFavorite: (product: Product, e: React.MouseEvent) => void;
  onStartChat?: (conversation: ChatConversation) => void;
  onRequireLogin?: () => void;
  onProductUpdated?: () => void;
  user?: any | null;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Rất tệ',
  2: 'Không hài lòng',
  3: 'Bình thường',
  4: 'Hài lòng',
  5: 'Rất uy tín',
};

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  isOpen,
  onClose,
  isFavorite,
  onToggleFavorite,
  onStartChat,
  onRequireLogin,
  onProductUpdated,
  user,
}) => {
  const [detailData, setDetailData] = useState<Product | null>(null);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [startingChat, setStartingChat] = useState(false);

  // Seller rating & reviews panel
  const [sellerRating, setSellerRating] = useState<SellerRatingSummary | null>(null);
  const [showSellerReviews, setShowSellerReviews] = useState(false);
  const [sellerReviewsData, setSellerReviewsData] = useState<UserReviewsResponse | null>(null);
  const [loadingSellerReviews, setLoadingSellerReviews] = useState(false);

  // Product review status & form
  const [reviewStatus, setReviewStatus] = useState<ProductReviewStatusResponse | null>(null);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewHover, setReviewHover] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Report state
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportReason, setReportReason] = useState('Hàng cấm / Vi phạm quy chế TNU');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportSuccessMessage, setReportSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    setDetailData(null);
    setCurrentImageIndex(0);
    setAuthNotice(null);
    setStartingChat(false);
    setSellerRating(product?.sellerRating ?? null);
    setShowSellerReviews(false);
    setSellerReviewsData(null);
    setReviewStatus(null);
    setShowReviewForm(false);
    setReviewRating(5);
    setReviewHover(0);
    setReviewComment('');
    setReviewError(null);
    setShowReportForm(false);
    setReportDetails('');
    setReportError(null);
    setReportSuccessMessage(null);
  }, [product?.id, isOpen]);

  // Fetch full product detail (includes sellerRating, buyerId, unmasked phone when logged in)
  useEffect(() => {
    if (!isOpen || !product?.id) return;
    let cancelled = false;
    const token = localStorage.getItem('tnu_access_token');
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;

    fetch(`${API_URL}/api/products/${product.id}`, { headers })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Product | null) => {
        if (!cancelled && data) {
          setDetailData(data);
          if (data.sellerRating) {
            setSellerRating(data.sellerRating);
          }
        }
      })
      .catch(() => {
        // Giữ nguyên dữ liệu từ danh sách
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, product?.id, user?.id]);

  // Fetch review status for this product when logged in
  useEffect(() => {
    const token = localStorage.getItem('tnu_access_token');
    if (!isOpen || !product?.id || !user?.id || !token) {
      setReviewStatus(null);
      return;
    }
    let cancelled = false;
    fetch(`${API_URL}/api/reviews/product/${product.id}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ProductReviewStatusResponse | null) => {
        if (!cancelled) {
          setReviewStatus(data);
        }
      })
      .catch(() => {
        if (!cancelled) setReviewStatus(null);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, product?.id, user?.id]);

  if (!isOpen || !product) return null;

  const activeProduct = detailData || product;
  const fallbackImage = 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600';
  const images =
    Array.isArray(activeProduct.images) && activeProduct.images.length > 0
      ? activeProduct.images
      : [fallbackImage];
  const safeImageIndex = currentImageIndex < images.length ? currentImageIndex : 0;
  const hasSellerPhone = Boolean(activeProduct.sellerPhone && activeProduct.sellerPhone.trim());
  const isSellerVerified = (activeProduct as any).isSellerVerified === true;

  const ownerId = activeProduct.userId;
  const isOwner = Boolean(user?.id && ownerId && String(user.id) === String(ownerId));
  const aiPricing = normalizeAiPricingMetadata(activeProduct.aiMetadata);
  const aiSuggestedMin = aiPricing?.suggestedMin ?? aiPricing?.priceRange?.min;
  const aiSuggestedMax = aiPricing?.suggestedMax ?? aiPricing?.priceRange?.max;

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
    if (!activeProduct.sellerPhone) return;
    if (!user) {
      setAuthNotice('Đăng nhập tài khoản sinh viên TNU để xem SĐT và nhắn Zalo người bán.');
      return;
    }
    const cleanPhone = activeProduct.sellerPhone.replace(/\s+/g, '');
    navigator.clipboard.writeText(cleanPhone);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenZalo = () => {
    if (!hasSellerPhone) {
      return;
    }
    if (!user) {
      if (onRequireLogin) {
        onRequireLogin();
      } else {
        setAuthNotice('Đăng nhập tài khoản sinh viên TNU để xem SĐT và nhắn Zalo người bán.');
      }
      return;
    }
    const cleanPhone = activeProduct.sellerPhone!.replace(/\s+/g, '');
    window.open(`https://zalo.me/${cleanPhone}`, '_blank');
  };

  const handleStartDirectChat = async () => {
    setAuthNotice(null);
    const token = localStorage.getItem('tnu_access_token');
    if (!user || !token) {
      if (onRequireLogin) {
        onRequireLogin();
      } else {
        setAuthNotice('Vui lòng đăng nhập tài khoản sinh viên TNU để nhắn tin trực tiếp.');
      }
      return;
    }

    setStartingChat(true);
    try {
      const res = await fetch(`${API_URL}/api/chat/conversations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ productId: activeProduct.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Không thể mở cuộc trò chuyện');
      }
      onStartChat?.(data as ChatConversation);
    } catch (err: any) {
      setAuthNotice(err?.message || 'Lỗi kết nối khi mở cuộc trò chuyện.');
    } finally {
      setStartingChat(false);
    }
  };

  const loadSellerReviews = async (sellerId: string) => {
    setLoadingSellerReviews(true);
    try {
      const res = await fetch(`${API_URL}/api/reviews/user/${sellerId}`);
      if (!res.ok) throw new Error('Không thể tải danh sách đánh giá');
      const data: UserReviewsResponse = await res.json();
      setSellerReviewsData(data);
      setSellerRating({ avgRating: data.avgRating, totalReviews: data.totalReviews });
    } catch {
      // Bỏ qua lỗi im lặng
    } finally {
      setLoadingSellerReviews(false);
    }
  };

  const handleToggleSellerReviews = () => {
    if (!ownerId) return;
    const next = !showSellerReviews;
    setShowSellerReviews(next);
    if (next && !sellerReviewsData) {
      loadSellerReviews(ownerId);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem('tnu_access_token');
    if (!token || !user || submittingReview) return;

    setSubmittingReview(true);
    setReviewError(null);
    try {
      const res = await fetch(`${API_URL}/api/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId: activeProduct.id,
          rating: reviewRating,
          comment: reviewComment.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Không thể gửi đánh giá');
      }
      setReviewStatus({ canReview: false, existingReview: data as ReviewItem });
      setShowReviewForm(false);
      setReviewComment('');
      if (ownerId) {
        loadSellerReviews(ownerId);
      }
      onProductUpdated?.();
    } catch (err: any) {
      setReviewError(err?.message || 'Lỗi kết nối khi gửi đánh giá.');
    } finally {
      setSubmittingReview(false);
    }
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

              {/* AI Pricing Reference Card */}
              {aiPricing && (aiSuggestedMin || aiSuggestedMax || aiPricing.suggestedPrice || aiPricing.comparableCount !== undefined) && (
                <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-3.5 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Góc tham chiếu định giá AI</span>
                    </span>
                    {aiPricing.provider && (() => {
                      const badge = getAiProviderBadge(aiPricing.provider);
                      return (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.className}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${badge.dotClass}`} />
                          {badge.label}
                        </span>
                      );
                    })()}
                  </div>

                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <span className="text-[11px] text-slate-600 block">Khoảng giá tham khảo</span>
                      <span className="text-sm font-extrabold text-emerald-700">
                        {aiSuggestedMin && aiSuggestedMax
                          ? `${formatVnd(aiSuggestedMin)} – ${formatVnd(aiSuggestedMax)}`
                          : aiPricing.suggestedPrice
                            ? formatVnd(aiPricing.suggestedPrice)
                            : aiSuggestedMin
                              ? formatVnd(aiSuggestedMin)
                              : aiSuggestedMax
                                ? formatVnd(aiSuggestedMax)
                                : 'Đang cập nhật'}
                      </span>
                    </div>

                    {aiPricing.comparableCount !== undefined && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-white border border-emerald-200 px-2.5 py-1 rounded-xl">
                        <Database className="w-3 h-3 text-emerald-600" />
                        <span>
                          {aiPricing.comparableCount > 0
                            ? `Đối chiếu ${aiPricing.comparableCount} tin cùng loại`
                            : 'Chưa có tin cùng loại đối chiếu'}
                        </span>
                      </span>
                    )}
                  </div>

                  {(aiPricing.minPrice || aiPricing.avgPrice || aiPricing.maxPrice) && (
                    <div className="grid grid-cols-3 gap-1.5 pt-1 text-[11px]">
                      <div className="bg-white/90 border border-emerald-100 rounded-lg px-2 py-1 text-center">
                        <span className="text-[10px] text-slate-500 block">MIN</span>
                        <span className="font-bold text-slate-800">
                          {aiPricing.minPrice ? formatVnd(aiPricing.minPrice) : '—'}
                        </span>
                      </div>
                      <div className="bg-white/90 border border-emerald-100 rounded-lg px-2 py-1 text-center">
                        <span className="text-[10px] text-emerald-700 block">AVG</span>
                        <span className="font-bold text-emerald-800">
                          {aiPricing.avgPrice ? formatVnd(aiPricing.avgPrice) : '—'}
                        </span>
                      </div>
                      <div className="bg-white/90 border border-emerald-100 rounded-lg px-2 py-1 text-center">
                        <span className="text-[10px] text-slate-500 block">MAX</span>
                        <span className="font-bold text-slate-800">
                          {aiPricing.maxPrice ? formatVnd(aiPricing.maxPrice) : '—'}
                        </span>
                      </div>
                    </div>
                  )}

                  <p className="text-[10px] text-slate-500 leading-snug">
                    Dữ liệu tham khảo giúp bạn ước lượng mức giá hợp lý khi thương lượng trực tiếp.
                  </p>
                </div>
              )}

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
              <div className="bg-emerald-50/60 border border-emerald-200/80 p-4 rounded-2xl space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                      <span className="truncate">{activeProduct.sellerName}</span>
                      {isSellerVerified && (
                        <span title="Sinh viên TNU đã xác thực" className="inline-flex items-center shrink-0">
                          <CheckCircle className="w-4 h-4 text-emerald-600" />
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-emerald-700 font-medium block">
                      {isSellerVerified
                        ? 'Sinh viên TNU đã xác thực thẻ'
                        : 'Thành viên Chợ Đồ Cũ Đại học Thái Nguyên'}
                    </span>

                    {ownerId && (
                      <button
                        type="button"
                        onClick={handleToggleSellerReviews}
                        className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2.5 py-0.5 rounded-lg transition-colors"
                      >
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {sellerRating && sellerRating.totalReviews > 0 ? (
                          <span>
                            {sellerRating.avgRating.toFixed(1)} ({sellerRating.totalReviews} đánh giá)
                          </span>
                        ) : (
                          <span>Chưa có đánh giá</span>
                        )}
                        {showSellerReviews ? (
                          <ChevronUp className="w-3.5 h-3.5 ml-0.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 ml-0.5" />
                        )}
                      </button>
                    )}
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
                      <span>{getDisplayPhone(activeProduct.sellerPhone!)}</span>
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
                      Chưa cung cấp SĐT
                    </span>
                  )}
                </div>

                {/* Expandable Seller Reviews List */}
                {showSellerReviews && (
                  <div className="pt-2.5 border-t border-emerald-200/70 space-y-2 max-h-52 overflow-y-auto">
                    {loadingSellerReviews ? (
                      <div className="flex items-center justify-center py-4 gap-2 text-xs text-slate-500">
                        <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                        <span>Đang tải nhận xét...</span>
                      </div>
                    ) : !sellerReviewsData || sellerReviewsData.reviews.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-2 italic">
                        Người bán này chưa có nhận xét nào từ giao dịch hoàn tất.
                      </p>
                    ) : (
                      sellerReviewsData.reviews.map((rev) => (
                        <div
                          key={rev.id}
                          className="bg-white border border-slate-200/80 rounded-xl p-2.5 space-y-1 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-800 truncate">
                              {rev.reviewer?.fullName || 'Sinh viên TNU'}
                            </span>
                            <div className="flex items-center gap-0.5 shrink-0">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  className={`w-3 h-3 ${
                                    s <= rev.rating
                                      ? 'fill-amber-400 text-amber-400'
                                      : 'text-slate-200'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                          {rev.productTitle && (
                            <p className="text-[10px] text-emerald-700 font-medium truncate">
                              Sản phẩm: {rev.productTitle}
                            </p>
                          )}
                          {rev.comment && (
                            <p className="text-slate-600 leading-snug">{rev.comment}</p>
                          )}
                          <p className="text-[10px] text-slate-400">
                            {new Date(rev.createdAt).toLocaleDateString('vi-VN')}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Product Review Section (for confirmed buyer or existing review) */}
              {reviewStatus?.existingReview && (
                <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      Đánh giá cho giao dịch này
                    </span>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= reviewStatus.existingReview!.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-[11px] font-semibold text-slate-700">
                    Bởi {reviewStatus.existingReview.reviewer?.fullName || 'Người mua'} •{' '}
                    {new Date(reviewStatus.existingReview.createdAt).toLocaleDateString('vi-VN')}
                  </p>
                  {reviewStatus.existingReview.comment && (
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {reviewStatus.existingReview.comment}
                    </p>
                  )}
                </div>
              )}

              {user && reviewStatus?.canReview && !reviewStatus.existingReview && (
                <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-3.5 space-y-2.5">
                  {!showReviewForm ? (
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs text-amber-900">
                        <span className="font-bold block">Giao dịch đã hoàn tất!</span>
                        <span className="text-[11px]">
                          Hãy đánh giá uy tín người bán để hỗ trợ cộng đồng TNU.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setReviewError(null);
                          setShowReviewForm(true);
                        }}
                        className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-xs shrink-0 transition-colors"
                      >
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <span>Đánh giá ngay</span>
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitReview} className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-amber-900">
                          Đánh giá người bán (1–5 sao)
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowReviewForm(false)}
                          className="text-xs text-slate-500 hover:text-slate-700 font-semibold"
                        >
                          Hủy
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => {
                            const filled = star <= (reviewHover || reviewRating);
                            return (
                              <button
                                key={star}
                                type="button"
                                onMouseEnter={() => setReviewHover(star)}
                                onMouseLeave={() => setReviewHover(0)}
                                onClick={() => setReviewRating(star)}
                                className="p-0.5 transition-transform hover:scale-110"
                                aria-label={`${star} sao`}
                              >
                                <Star
                                  className={`w-6 h-6 ${
                                    filled ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                                  }`}
                                />
                              </button>
                            );
                          })}
                        </div>
                        <span className="text-xs font-bold text-amber-800">
                          {RATING_LABELS[reviewHover || reviewRating]}
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Nhập nhận xét của bạn về sản phẩm và người bán (tùy chọn)..."
                        className="w-full text-xs bg-white border border-amber-200 rounded-xl p-2.5 text-slate-800 focus:outline-none focus:border-amber-500 resize-none"
                      />
                      {reviewError && (
                        <p className="text-[11px] text-red-600 font-medium flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{reviewError}</span>
                        </p>
                      )}
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={submittingReview}
                          className="inline-flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-xl transition-colors"
                        >
                          {submittingReview && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>Gửi đánh giá</span>
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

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
            <div className="flex items-center gap-2.5 pt-4 border-t border-slate-100">
              <button
                onClick={(e) => onToggleFavorite(activeProduct, e)}
                className={`p-3 rounded-xl border transition-colors flex items-center justify-center shrink-0 ${
                  isFavorite
                    ? 'bg-red-50 border-red-200 text-red-500'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
                title={isFavorite ? 'Bỏ yêu thích' : 'Lưu yêu thích'}
              >
                <Heart className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`} />
              </button>

              {isOwner ? (
                <div className="flex-1 text-center text-xs font-semibold text-slate-500 bg-slate-100 border border-slate-200 py-3 px-4 rounded-xl">
                  Đây là tin đăng của bạn
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={startingChat || !ownerId}
                    onClick={handleStartDirectChat}
                    className={`flex-1 font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-all ${
                      ownerId
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/30 disabled:opacity-60'
                        : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {startingChat ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <MessageSquare className="w-5 h-5" />
                    )}
                    <span>
                      {!ownerId
                        ? 'Chưa hỗ trợ nhắn tin'
                        : user
                          ? 'Nhắn tin trực tiếp'
                          : 'Đăng nhập để nhắn tin'}
                    </span>
                  </button>

                  {hasSellerPhone && (
                    <button
                      type="button"
                      onClick={handleOpenZalo}
                      className="px-4 py-3 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shrink-0"
                      title="Liên hệ phụ qua Zalo"
                    >
                      <Phone className="w-4 h-4" />
                      <span>Zalo</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};