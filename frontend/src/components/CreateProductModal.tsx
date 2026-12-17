import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Upload,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Trash2,
  MapPin,
  Tag,
  DollarSign,
  User,
  Phone,
  FileText,
  RotateCcw,
  ExternalLink,
  Database,
  Globe,
  Check,
  TrendingUp,
  Search,
  Package,
} from 'lucide-react';
import { API_URL } from '../config';
import type { AiPricingMetadata, CampusItem, CategoryItem } from '../types';
import {
  DEFAULT_META_CAMPUSES,
  DEFAULT_META_CATEGORIES,
  getProductStatusBadgeClass,
} from '../constants/tnu';
import { compressImage } from '../utils/imageCompress';
import {
  buildQuickMarketSearchUrls,
  formatVnd,
  getAiProviderBadge,
  normalizeAiPricingMetadata,
} from '../utils/aiPricing';

interface CreateProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  user?: any | null;
  categories?: CategoryItem[];
  campuses?: CampusItem[];
}

const AI_CONDITIONS = [
  { value: '', label: 'Để AI tự đánh giá qua ảnh' },
  { value: 'Mới 99% (Likenew / Fullbox)', label: 'Mới 99% (Likenew / Fullbox)' },
  { value: 'Mới 90 - 95% (Ít dùng)', label: 'Mới 90 - 95% (Ít dùng)' },
  { value: 'Đã qua sử dụng (80 - 85%)', label: 'Đã qua sử dụng (80 - 85%)' },
  { value: 'Cũ / Có trầy xước (60 - 75%)', label: 'Cũ / Có trầy xước (60 - 75%)' },
];

export const CreateProductModal: React.FC<CreateProductModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  user,
  categories = DEFAULT_META_CATEGORIES,
  campuses = DEFAULT_META_CAMPUSES,
}) => {
  const categoryOptions =
    categories.length > 0
      ? categories.map((c) => c.name)
      : DEFAULT_META_CATEGORIES.map((c) => c.name);
  const universityList = campuses.filter((c) => c.type === 'university').map((c) => c.name);
  const campusOptions =
    universityList.length > 0
      ? universityList
      : DEFAULT_META_CAMPUSES.filter((c) => c.type === 'university').map((c) => c.name);
  const areaOptions = campuses.filter((c) => c.type === 'area').map((c) => c.name);
  const [files, setFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);

  // Quick AI hints
  const [quickTitle, setQuickTitle] = useState('');
  const [quickCondition, setQuickCondition] = useState('');
  const [quickNotes, setQuickNotes] = useState('');

  // AI analysis state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<AiPricingMetadata | null>(null);
  const [priceAppliedFlash, setPriceAppliedFlash] = useState(false);

  // Form fields
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(categoryOptions[0] || '');
  const [price, setPrice] = useState<number | ''>('');
  const [condition, setCondition] = useState('');
  const [campus, setCampus] = useState(campusOptions[0] || '');
  const [location, setLocation] = useState('Khu trọ Z115, Tân Thịnh');
  const [sellerName, setSellerName] = useState('Sinh viên TNU');
  const [sellerPhone, setSellerPhone] = useState('');
  const [showPhone, setShowPhone] = useState(false);
  const [description, setDescription] = useState('');

  // Submitting state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const resetForm = () => {
    setPreviewUrls((prev) => {
      prev.forEach((url) => URL.revokeObjectURL(url));
      return [];
    });
    setFiles([]);
    setQuickTitle('');
    setQuickCondition('');
    setQuickNotes('');
    setIsAnalyzing(false);
    setAiError(null);
    setAiAnalysisResult(null);
    setPriceAppliedFlash(false);
    setTitle('');
    setCategory(categoryOptions[0] || '');
    setPrice('');
    setCondition('');
    setDescription('');
    setShowPhone(false);
    setIsSubmitting(false);
    setSubmitError(null);

    if (user) {
      setSellerName(user.fullName || 'Sinh viên TNU');
      setSellerPhone(user.phone || '');
      setCampus(
        user.university && campusOptions.includes(user.university)
          ? user.university
          : campusOptions[0] || '',
      );
      setLocation(user.area || areaOptions[0] || 'Khu trọ Z115, Tân Thịnh');
    } else {
      setSellerName('Sinh viên TNU');
      setSellerPhone('');
      setCampus(campusOptions[0] || '');
      setLocation(areaOptions[0] || 'Khu trọ Z115, Tân Thịnh');
    }
  };

  // Reset form, errors, and AI result when modal closes
  useEffect(() => {
    if (!isOpen) {
      resetForm();
    }
  }, [isOpen]);

  // Reset form when active user account changes
  useEffect(() => {
    resetForm();
  }, [user?.id]);

  // Auto-fill user info if logged in
  useEffect(() => {
    if (user && isOpen) {
      if (user.fullName) setSellerName(user.fullName);
      if (user.phone) setSellerPhone(user.phone);
      if (user.university && campusOptions.includes(user.university)) {
        setCampus(user.university);
      }
      if (user.area) setLocation(user.area);
    }
  }, [user, isOpen]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selectedFiles = Array.from(e.target.files);
      const remainingSlots = Math.max(0, 10 - files.length);
      const addedFilesRaw = selectedFiles.slice(0, remainingSlots);
      if (addedFilesRaw.length === 0) return;

      const compressedFiles = await Promise.all(
        addedFilesRaw.map((file) => compressImage(file, 1280, 0.82))
      );

      const addedPreviews = compressedFiles.map((file) => URL.createObjectURL(file));
      setFiles((prev) => [...prev, ...compressedFiles]);
      setPreviewUrls((prev) => [...prev, ...addedPreviews]);
      e.target.value = '';
    }
  };

  const handleRemoveImage = (index: number) => {
    if (previewUrls[index]) {
      URL.revokeObjectURL(previewUrls[index]);
    }
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleApplySuggestedPrice = (targetPrice: number) => {
    if (!Number.isFinite(targetPrice) || targetPrice <= 0) return;
    setPrice(Math.round(targetPrice));
    setPriceAppliedFlash(true);
    setTimeout(() => setPriceAppliedFlash(false), 1800);
  };

  const handleAiAnalyze = async () => {
    setIsAnalyzing(true);
    setAiError(null);
    setPriceAppliedFlash(false);
    try {
      const formData = new FormData();
      if (files.length > 0) {
        formData.append('image', files[0]);
      }
      if (quickTitle.trim()) formData.append('title', quickTitle.trim());
      if (quickCondition) formData.append('condition', quickCondition);
      if (quickNotes.trim()) formData.append('notes', quickNotes.trim());
      if (category) formData.append('category', category);

      const token = localStorage.getItem('tnu_access_token');
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch(`${API_URL}/api/ai/analyze-product`, {
        method: 'POST',
        headers,
        body: formData,
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => null);
        if (response.status === 429) {
          throw new Error(
            errData?.message ||
              'Bạn đã vượt quá giới hạn lượt gọi AI (tối đa 10 lượt/phút). Vui lòng đợi khoảng 1 phút rồi thử lại.',
          );
        }
        throw new Error(errData?.message || `Lỗi AI API: ${response.statusText}`);
      }

      const data = await response.json();
      if (data.suggestedTitle) setTitle(data.suggestedTitle);
      if (data.category && categoryOptions.includes(data.category)) setCategory(data.category);
      if (data.condition) setCondition(data.condition);
      if (data.description) setDescription(data.description);

      const normalized = normalizeAiPricingMetadata(data);
      const isFallbackNoData =
        normalized?.provider === 'fallback' && (normalized?.comparableCount ?? 0) === 0;
      const recommended = normalized?.suggestedPrice;
      if (!isFallbackNoData && recommended && !Number.isNaN(recommended)) {
        setPrice(recommended);
      }

      setAiAnalysisResult(normalized);
    } catch (err: any) {
      setAiError(err.message || 'Không thể kết nối dịch vụ AI phân tích sản phẩm.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user?.isBanned) {
      setSubmitError('Tài khoản của bạn đã bị khóa quyền đăng tin.');
      return;
    }
    const priceNum = Number(price);
    if (isNaN(priceNum) || priceNum < 1000 || priceNum > 500000000) {
      setSubmitError('Giá sản phẩm phải từ 1.000đ đến 500.000.000đ.');
      return;
    }
    const trimmedPhone = sellerPhone.trim();
    if (showPhone && !/^0\d{9}$/.test(trimmedPhone)) {
      setSubmitError('Vui lòng nhập số điện thoại gồm đúng 10 chữ số và bắt đầu bằng số 0 khi bật hiển thị SĐT.');
      return;
    }
    if (!title || price === '' || !sellerName) {
      setSubmitError('Vui lòng điền đầy đủ tiêu đề, giá bán và tên người bán.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('category', category);
      formData.append('price', String(price));
      formData.append('condition', condition || 'Đã qua sử dụng');
      formData.append('campus', campus);
      formData.append('location', location);
      formData.append('sellerName', sellerName);
      formData.append('showPhone', String(showPhone));
      formData.append('sellerPhone', showPhone ? trimmedPhone : '');
      formData.append('description', description);
      if (aiAnalysisResult) {
        formData.append('aiMetadata', JSON.stringify(aiAnalysisResult));
      }

      files.forEach((file) => {
        formData.append('images', file);
      });

      const token = localStorage.getItem('tnu_access_token');
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch(`${API_URL}/api/products`, {
        method: 'POST',
        headers,
        body: formData,
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => null);
        throw new Error(errData?.message || `Lỗi đăng sản phẩm: ${response.statusText}`);
      }

      resetForm();
      onSuccess();
      onClose();
    } catch (err: any) {
      setSubmitError(err.message || 'Không thể đăng sản phẩm lên hệ thống.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 relative max-h-[90vh] overflow-y-auto scrollbar-thin">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors z-10"
        >
          <X className="w-4 h-4" strokeWidth={1.75} />
        </button>

        <div className="flex items-center justify-between gap-3 mb-5 pr-10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 bg-emerald-50 text-emerald-700 border border-emerald-200/60 rounded-xl flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-semibold text-slate-900 truncate">Đăng tin Thanh lý bằng AI</h2>
              <p className="text-xs text-slate-500">
                Tải ảnh lên để AI tra cứu giá thị trường thực tế và gợi ý giá bán hợp lý
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetForm}
            className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 shrink-0"
            title="Làm mới form"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Làm mới</span>
          </button>
        </div>

        {user?.isBanned && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-2xl text-red-700 text-xs flex items-start gap-2">
            <AlertCircle className="w-5 h-5 shrink-0 text-red-500 mt-0.5" />
            <div>
              <span className="font-bold block mb-0.5 text-red-800">Tài khoản của bạn đã bị khóa quyền đăng tin</span>
              <span>Lý do: {user.banReason || 'Vi phạm quy chế cộng đồng'}. Vui lòng liên hệ <a href="mailto:admin@tnu.edu.vn" className="underline font-semibold">admin@tnu.edu.vn</a> để được hỗ trợ.</span>
            </div>
          </div>
        )}

        {/* Step 1: Upload Images */}
        <div className="space-y-4 mb-6 bg-slate-50 p-4 rounded-2xl border border-slate-200">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
            1. Hình ảnh sản phẩm (Tối đa 10 ảnh, ≤ 5MB/ảnh)
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {previewUrls.map((url, idx) => (
              <div
                key={idx}
                className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 bg-white group shadow-sm"
              >
                <img src={url} alt={`preview ${idx}`} className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => handleRemoveImage(idx)}
                  className="absolute top-1 right-1 bg-red-600/90 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            {files.length < 10 && (
              <label className="border-2 border-dashed border-emerald-300 hover:border-emerald-500 rounded-xl aspect-square flex flex-col items-center justify-center cursor-pointer bg-emerald-50/50 hover:bg-emerald-50 transition-colors text-emerald-700">
                <Upload className="w-6 h-6 mb-1 text-emerald-600" />
                <span className="text-xs font-semibold">Thêm ảnh</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>

        {/* Quick AI Assist Bar */}
        <div className="space-y-3 mb-6 bg-emerald-900/5 p-4 rounded-2xl border border-emerald-200/60">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span>Trợ lý AI Tra cứu giá & Phân tích</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Tên / cấu hình sản phẩm (vd: Dell 15 DC15250 i3...)"
              className="sm:col-span-2 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:border-emerald-500 focus:outline-none"
            />
            <select
              value={quickCondition}
              onChange={(e) => setQuickCondition(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:border-emerald-500 focus:outline-none text-slate-700"
            >
              {AI_CONDITIONS.map((opt) => (
                <option key={opt.value || 'auto'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={quickNotes}
              onChange={(e) => setQuickNotes(e.target.value)}
              placeholder="Ghi chú thêm (vd: Mua 3 tháng, còn bảo hành)"
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            disabled={isAnalyzing}
            onClick={handleAiAnalyze}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 rounded-xl text-xs shadow-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                <span>AI đang tra cứu giá thị trường thực tế và tính khấu hao...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" strokeWidth={1.75} />
                <span>AI Phân tích &amp; Định giá theo thị trường</span>
              </>
            )}
          </button>

          {aiError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
              <span>{aiError}</span>
            </div>
          )}

          {aiAnalysisResult && (() => {
            const providerBadge = getAiProviderBadge(aiAnalysisResult.provider);
            const suggestedMin = aiAnalysisResult.suggestedMin ?? aiAnalysisResult.priceRange?.min;
            const suggestedMax = aiAnalysisResult.suggestedMax ?? aiAnalysisResult.priceRange?.max;
            const recommendedPrice = aiAnalysisResult.suggestedPrice;
            const isCurrentPriceRecommended =
              recommendedPrice !== undefined && Number(price) === Math.round(recommendedPrice);
            const comparableCount = aiAnalysisResult.comparableCount;
            const isFallbackNoData =
              aiAnalysisResult.provider === 'fallback' && (comparableCount ?? 0) === 0;
            const hasDbStats = Boolean(
              aiAnalysisResult.minPrice ||
                aiAnalysisResult.avgPrice ||
                aiAnalysisResult.maxPrice ||
                (comparableCount !== undefined && comparableCount > 0),
            );

            return (
              <div className="p-4 bg-white border border-emerald-200 rounded-2xl shadow-sm space-y-3 text-xs">
                {/* Header + Provider Badge */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-emerald-900 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Kết quả AI Định giá Hybrid</span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${providerBadge.className}`}
                    title={`Tầng xử lý AI: ${providerBadge.label}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${providerBadge.dotClass}`} />
                    <span>{providerBadge.label}</span>
                  </span>
                </div>

                {/* Suggested Price Range + 1-tap Apply */}
                {isFallbackNoData ? (
                  <div className="bg-amber-50/80 border border-amber-200/80 rounded-xl p-3 flex items-start gap-2 text-amber-900">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <p className="text-[11px] leading-relaxed">
                      Hiện chưa đủ dữ liệu tham chiếu tự động cho sản phẩm này. Vui lòng tự nhập mức giá bán phù hợp ở ô bên dưới.
                    </p>
                  </div>
                ) : (suggestedMin || suggestedMax || recommendedPrice) && (
                  <div className="bg-emerald-50/80 border border-emerald-200/80 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <span className="text-[11px] font-semibold text-emerald-800 flex items-center gap-1">
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Khoảng giá đề xuất</span>
                      </span>
                      <div className="text-base font-extrabold text-emerald-700 tracking-tight">
                        {suggestedMin && suggestedMax
                          ? `${formatVnd(suggestedMin)} – ${formatVnd(suggestedMax)}`
                          : formatVnd((recommendedPrice ?? suggestedMin ?? suggestedMax)!)}
                      </div>
                      {recommendedPrice !== undefined && (
                        <p className="text-[11px] text-slate-600">
                          Mức gợi ý tối ưu:{' '}
                          <strong className="text-slate-900">{formatVnd(recommendedPrice)}</strong>
                        </p>
                      )}
                    </div>

                    {recommendedPrice !== undefined && (
                      <button
                        type="button"
                        onClick={() => handleApplySuggestedPrice(recommendedPrice)}
                        className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 shadow-xs ${
                          priceAppliedFlash || isCurrentPriceRecommended
                            ? 'bg-emerald-700 text-white'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>
                          {priceAppliedFlash
                            ? 'Đã áp dụng giá!'
                            : isCurrentPriceRecommended
                              ? 'Đang dùng giá đề xuất'
                              : `Áp dụng ${formatVnd(recommendedPrice)}`}
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {/* 2-Source Hybrid Breakdown */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {/* (a) Internal TNU Market Stats */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                          <Database className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>Nội bộ Chợ TNU</span>
                        </span>
                        <span className="text-[10px] font-semibold text-emerald-800 bg-white border border-emerald-200 px-2 py-0.5 rounded-full">
                          Đối chiếu {comparableCount ?? 0} tin cùng loại trên sàn
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        <div className="bg-white border border-slate-200/80 rounded-lg p-1.5 text-center">
                          <span className="block text-[9px] font-semibold text-slate-500 uppercase">
                            MIN
                          </span>
                          <span className="block text-[11px] font-bold text-slate-900 mt-0.5 truncate">
                            {aiAnalysisResult.minPrice ? formatVnd(aiAnalysisResult.minPrice) : '—'}
                          </span>
                        </div>
                        <div className="bg-white border border-emerald-200/80 rounded-lg p-1.5 text-center">
                          <span className="block text-[9px] font-semibold text-emerald-700 uppercase">
                            AVG
                          </span>
                          <span className="block text-[11px] font-bold text-emerald-800 mt-0.5 truncate">
                            {aiAnalysisResult.avgPrice ? formatVnd(aiAnalysisResult.avgPrice) : '—'}
                          </span>
                        </div>
                        <div className="bg-white border border-slate-200/80 rounded-lg p-1.5 text-center">
                          <span className="block text-[9px] font-semibold text-slate-500 uppercase">
                            MAX
                          </span>
                          <span className="block text-[11px] font-bold text-slate-900 mt-0.5 truncate">
                            {aiAnalysisResult.maxPrice ? formatVnd(aiAnalysisResult.maxPrice) : '—'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {!hasDbStats && (
                      <p className="text-[10px] text-slate-500 italic leading-snug">
                        Chưa có đủ tin cùng danh mục trong CSDL để thống kê MIN/AVG/MAX.
                      </p>
                    )}

                    {aiAnalysisResult.internalSamples && aiAnalysisResult.internalSamples.length > 0 && (
                      <div className="pt-2 mt-1 border-t border-slate-200/80 space-y-1.5">
                        <span className="block text-[10px] font-bold text-slate-600">
                          Dẫn chứng nội bộ (Trên Chợ TNU)
                        </span>
                        <div className="space-y-1.5">
                          {aiAnalysisResult.internalSamples.slice(0, 3).map((sample) => (
                            <div
                              key={sample.id}
                              className="flex items-center gap-2 bg-white border border-slate-200/80 rounded-lg p-1.5"
                            >
                              {sample.image ? (
                                <img
                                  src={sample.image}
                                  alt={sample.title}
                                  className="w-10 h-10 rounded-md object-cover shrink-0 border border-slate-100 bg-slate-100"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-md shrink-0 border border-slate-200 bg-slate-100 flex items-center justify-center text-slate-400">
                                  <Package className="w-4 h-4" />
                                </div>
                              )}
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <p className="text-[11px] font-semibold text-slate-800 truncate" title={sample.title}>
                                  {sample.title}
                                </p>
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[11px] font-extrabold text-emerald-700 shrink-0">
                                    {formatVnd(sample.price)}
                                  </span>
                                  <span
                                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 leading-none ${getProductStatusBadgeClass(sample.status)}`}
                                  >
                                    {sample.status}
                                  </span>
                                </div>
                                {sample.condition && (
                                  <p className="text-[10px] text-slate-500 truncate" title={sample.condition}>
                                    Tình trạng: {sample.condition}
                                  </p>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* (b) External Market (Web) */}
                  <div className="bg-sky-50/60 border border-sky-200/80 rounded-xl p-3 space-y-2 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-bold text-sky-900 flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                        <span>Thị trường bên ngoài (Web)</span>
                      </span>

                      {aiAnalysisResult.externalMarket ? (
                        <div className="space-y-1.5">
                          {(aiAnalysisResult.externalMarket.minPrice || aiAnalysisResult.externalMarket.maxPrice) && (
                            <div className="bg-white/90 border border-sky-200/80 rounded-lg px-2.5 py-1.5">
                              <span className="block text-[9px] font-semibold text-sky-700 uppercase">
                                Mặt bằng giá ngoài sàn
                              </span>
                              <span className="text-xs font-extrabold text-sky-900">
                                {aiAnalysisResult.externalMarket.minPrice && aiAnalysisResult.externalMarket.maxPrice
                                  ? `${formatVnd(aiAnalysisResult.externalMarket.minPrice)} – ${formatVnd(aiAnalysisResult.externalMarket.maxPrice)}`
                                  : formatVnd(
                                      (aiAnalysisResult.externalMarket.minPrice ??
                                        aiAnalysisResult.externalMarket.maxPrice)!,
                                    )}
                              </span>
                            </div>
                          )}

                          {aiAnalysisResult.externalMarket.summary && (
                            <p className="text-[11px] text-slate-700 leading-snug">
                              {aiAnalysisResult.externalMarket.summary}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-500 italic py-1">
                          Tham chiếu nội bộ sàn &amp; phân tích AI
                        </p>
                      )}

                      {(() => {
                        const verifiedSources = aiAnalysisResult.externalMarket?.sources?.slice(0, 3) || [];
                        if (verifiedSources.length > 0) {
                          return (
                            <div className="pt-1.5 mt-1 border-t border-sky-200/70 space-y-1">
                              <span className="block text-[10px] font-bold text-sky-800">
                                Dẫn chứng ngoài web
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {verifiedSources.map((src, index) => (
                                  <a
                                    key={`${src.url}-${index}`}
                                    href={src.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2 py-1 bg-white hover:bg-sky-100 text-sky-800 rounded-md border border-sky-200 transition-colors max-w-full text-[10px] font-medium"
                                    title={src.title}
                                  >
                                    <span className="truncate max-w-[160px]">{src.title}</span>
                                    <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                  </a>
                                ))}
                              </div>
                            </div>
                          );
                        }
                        const { googleUrl, chototUrl } = buildQuickMarketSearchUrls(
                          title || quickTitle || category,
                        );
                        return (
                          <div className="pt-1.5 mt-1 border-t border-sky-200/70 space-y-1.5">
                            <span className="flex items-center gap-1 text-[10px] font-bold text-sky-800">
                              <Search className="w-2.5 h-2.5 shrink-0" />
                              <span>Tra cứu thêm giá thị trường</span>
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              <a
                                href={googleUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-1 bg-white hover:bg-sky-100 text-sky-800 rounded-md border border-sky-200 transition-colors text-[10px] font-semibold"
                              >
                                <span>Google Search</span>
                                <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                              </a>
                              <a
                                href={chototUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-1 bg-white hover:bg-amber-50 text-amber-800 rounded-md border border-amber-200 transition-colors text-[10px] font-semibold"
                              >
                                <span>Chợ Tốt</span>
                                <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                              </a>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>

                {aiAnalysisResult.referenceNewPrice && (
                  <p className="text-slate-700">
                    <span className="font-semibold">Giá mới thị trường tham khảo:</span>{' '}
                    <span className="text-slate-900 font-bold">
                      {formatVnd(aiAnalysisResult.referenceNewPrice)}
                    </span>
                  </p>
                )}

                {aiAnalysisResult.depreciationNote && (
                  <p className="text-slate-700 bg-emerald-50/60 px-2.5 py-1.5 rounded-lg border border-emerald-100">
                    <span className="font-semibold text-emerald-800">Khấu hao: </span>
                    {aiAnalysisResult.depreciationNote}
                  </p>
                )}

                {aiAnalysisResult.reason && (
                  <div className="text-slate-700 bg-slate-50 px-3 py-2 rounded-lg border border-slate-100 leading-relaxed">
                    <span className="font-semibold text-slate-800">Giải thích từ AI: </span>
                    {aiAnalysisResult.reason}
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Step 2: Detailed Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <Tag className="w-3.5 h-3.5 text-emerald-600" />
                <span>Tiêu đề sản phẩm *</span>
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="vd: Thanh lý quạt điện mini phòng trọ"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <Tag className="w-3.5 h-3.5 text-emerald-600" />
                <span>Danh mục</span>
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-500 focus:outline-none"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                <span>Giá bán (VNĐ) *</span>
              </label>
              <input
                type="number"
                required
                min={0}
                value={price}
                onChange={(e) => setPrice(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="vd: 80000"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <Tag className="w-3.5 h-3.5 text-emerald-600" />
                <span>Tình trạng sản phẩm</span>
              </label>
              <input
                type="text"
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                placeholder="vd: Mới 95%, ít dùng, còn bảo hành"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                <span>Trường Đại học (Campus)</span>
              </label>
              <select
                value={campus}
                onChange={(e) => setCampus(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-500 focus:outline-none"
              >
                {campusOptions.map((campusName) => (
                  <option key={campusName} value={campusName}>
                    {campusName}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                <span>Khu vực trọ / Địa điểm giao dịch</span>
              </label>
              <input
                type="text"
                list="tnu-area-suggestions"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="vd: Khu trọ Z115, Tân Thịnh"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-500 focus:outline-none"
              />
              {areaOptions.length > 0 && (
                <datalist id="tnu-area-suggestions">
                  {areaOptions.map((area) => (
                    <option key={area} value={area} />
                  ))}
                </datalist>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-emerald-600" />
                <span>Tên người bán / Sinh viên *</span>
              </label>
              <input
                type="text"
                required
                value={sellerName}
                onChange={(e) => setSellerName(e.target.value)}
                placeholder="vd: Nguyễn Văn A"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
              <label className="flex items-start justify-between gap-3 cursor-pointer">
                <div className="space-y-0.5 min-w-0">
                  <span className="text-xs font-semibold text-slate-800 block">
                    Hiển thị SĐT/Zalo cho sinh viên đã đăng nhập
                  </span>
                  <span className="text-[11px] text-slate-500 block">
                    Khuyến nghị trao đổi qua Chat 1–1 để bảo vệ quyền riêng tư
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={showPhone}
                  onChange={(e) => setShowPhone(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 shrink-0 cursor-pointer accent-emerald-600"
                />
              </label>

              {showPhone && (
                <div className="space-y-1 pt-1 border-t border-slate-200/80">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Số điện thoại / Zalo *</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={sellerPhone}
                    onChange={(e) => setSellerPhone(e.target.value)}
                    placeholder="vd: 0912345678"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
              <FileText className="w-3.5 h-3.5 text-emerald-600" />
              <span>Mô tả chi tiết sản phẩm</span>
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mô tả tình trạng, phụ kiện đi kèm, lý do thanh lý..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {submitError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={isSubmitting || user?.isBanned}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl text-xs shadow-md transition-all flex items-center gap-2 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang đăng tin...</span>
                </>
              ) : (
                <span>Đăng tin ngay</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};