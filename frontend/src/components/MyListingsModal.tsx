import React, { useState, useEffect } from 'react';
import type { CampusItem, CategoryItem, Product, ProductStatus, PotentialBuyer } from '../types';
import { X, Trash2, ShoppingBag, MapPin, Loader2, AlertCircle, Edit3, Save, CheckCircle2, Handshake, UserX } from 'lucide-react';
import { API_URL } from '../config.js';
import {
  DEFAULT_META_CAMPUSES,
  DEFAULT_META_CATEGORIES,
  PRODUCT_STATUS_OPTIONS,
  getProductStatusBadgeClass,
} from '../constants/tnu';

interface MyListingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProductChange: () => void;
  onRefreshProducts?: () => void;
  categories?: CategoryItem[];
  campuses?: CampusItem[];
}

export const MyListingsModal: React.FC<MyListingsModalProps> = ({
  isOpen,
  onClose,
  onProductChange,
  onRefreshProducts,
  categories = DEFAULT_META_CATEGORIES,
  campuses = DEFAULT_META_CAMPUSES,
}) => {
  const categoryOptions =
    categories.length > 0 ? categories.map((c) => c.name) : DEFAULT_META_CATEGORIES.map((c) => c.name);
  const universityOptions = campuses
    .filter((c) => c.type === 'university')
    .map((c) => c.name);
  const campusOptions =
    universityOptions.length > 0
      ? universityOptions
      : DEFAULT_META_CAMPUSES.filter((c) => c.type === 'university').map((c) => c.name);
  const [listings, setListings] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);
  const [appealFormOpenId, setAppealFormOpenId] = useState<string | null>(null);
  const [appealText, setAppealText] = useState('');
  const [appealSubmittingId, setAppealSubmittingId] = useState<string | null>(null);

  // Edit form state
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editPrice, setEditPrice] = useState<number | ''>('');
  const [editCondition, setEditCondition] = useState('');
  const [editCampus, setEditCampus] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  // Buyer picker state when marking as "Đã bán"
  const [completingProduct, setCompletingProduct] = useState<Product | null>(null);
  const [potentialBuyers, setPotentialBuyers] = useState<PotentialBuyer[]>([]);
  const [loadingBuyers, setLoadingBuyers] = useState(false);
  const [buyersError, setBuyersError] = useState<string | null>(null);
  const [selectedBuyerId, setSelectedBuyerId] = useState<string>('');
  const [confirmingComplete, setConfirmingComplete] = useState(false);

  const fetchMyListings = async () => {
    setLoading(true);
    setError(null);
    const token = localStorage.getItem('tnu_access_token');
    try {
      const res = await fetch(`${API_URL}/api/products/mine`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) throw new Error('Không thể tải danh sách tin đăng của bạn');
      const data = await res.json();
      setListings(data);
    } catch (err: any) {
      setError(err.message || 'Lỗi kết nối');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setEditingProductId(null);
      setEditError(null);
      setCompletingProduct(null);
      setPotentialBuyers([]);
      setSelectedBuyerId('');
      setBuyersError(null);
      fetchMyListings();
    }
  }, [isOpen]);

  const handleOpenEdit = (item: Product) => {
    if (editingProductId === item.id) {
      setEditingProductId(null);
      setEditError(null);
      return;
    }
    setEditingProductId(item.id);
    setEditTitle(item.title || '');
    setEditCategory(item.category || categoryOptions[0] || '');
    setEditPrice(item.price ?? '');
    setEditCondition(item.condition || '');
    setEditCampus(item.campus || '');
    setEditPhone(item.sellerPhone || '');
    setEditDescription(item.description || '');
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent, itemId: string) => {
    e.preventDefault();
    setEditError(null);

    if (!editTitle.trim()) {
      setEditError('Vui lòng nhập tiêu đề sản phẩm.');
      return;
    }

    const priceNum = Number(editPrice);
    if (editPrice === '' || Number.isNaN(priceNum) || priceNum < 1000 || priceNum > 500000000) {
      setEditError('Giá bán phải nằm trong khoảng từ 1.000đ đến 500.000.000đ.');
      return;
    }

    const trimmedPhone = editPhone.trim();
    if (trimmedPhone && !/^0\d{9}$/.test(trimmedPhone)) {
      setEditError('Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng số 0.');
      return;
    }

    setIsUpdating(true);
    const token = localStorage.getItem('tnu_access_token');
    try {
      const res = await fetch(`${API_URL}/api/products/${itemId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: editTitle.trim(),
          category: editCategory.trim() || undefined,
          price: priceNum,
          condition: editCondition.trim(),
          campus: editCampus.trim(),
          sellerPhone: trimmedPhone,
          description: editDescription.trim(),
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const msg = Array.isArray(errData?.message)
          ? errData.message.join(', ')
          : errData?.message;
        throw new Error(msg || 'Không thể cập nhật tin đăng. Vui lòng thử lại.');
      }

      setEditingProductId(null);
      await fetchMyListings();
      onProductChange();
      if (onRefreshProducts) {
        onRefreshProducts();
      }
    } catch (err: any) {
      setEditError(err.message || 'Có lỗi xảy ra khi cập nhật tin đăng.');
    } finally {
      setIsUpdating(false);
    }
  };

  const openBuyerPicker = async (product: Product) => {
    setCompletingProduct(product);
    setPotentialBuyers([]);
    setSelectedBuyerId('');
    setBuyersError(null);
    setLoadingBuyers(true);
    const token = localStorage.getItem('tnu_access_token');
    try {
      const res = await fetch(`${API_URL}/api/products/${product.id}/buyers`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.message || 'Không thể tải danh sách người đã nhắn tin hỏi mua');
      }
      const data: PotentialBuyer[] = await res.json();
      setPotentialBuyers(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setBuyersError(err?.message || 'Lỗi kết nối khi tải danh sách người mua');
    } finally {
      setLoadingBuyers(false);
    }
  };

  const handleConfirmComplete = async () => {
    if (!completingProduct || confirmingComplete) return;
    setConfirmingComplete(true);
    setBuyersError(null);
    const token = localStorage.getItem('tnu_access_token');
    try {
      const res = await fetch(`${API_URL}/api/products/${completingProduct.id}/complete`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(selectedBuyerId ? { buyerId: selectedBuyerId } : {}),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.message || 'Không thể xác nhận chốt bán');
      }
      const updated = await res.json();
      setListings((prev) => prev.map((p) => (p.id === completingProduct.id ? updated : p)));
      setCompletingProduct(null);
      onProductChange();
      if (onRefreshProducts) {
        onRefreshProducts();
      }
    } catch (err: any) {
      setBuyersError(err?.message || 'Lỗi khi chốt giao dịch');
    } finally {
      setConfirmingComplete(false);
    }
  };

  const handleChangeStatus = async (product: Product, newStatus: ProductStatus) => {
    if (product.status === newStatus) return;
    if (newStatus === 'Đã bán') {
      openBuyerPicker(product);
      return;
    }
    setActionId(product.id);
    const token = localStorage.getItem('tnu_access_token');
    try {
      const res = await fetch(`${API_URL}/api/products/${product.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.message || 'Không thể cập nhật trạng thái');
      }
      const updated = await res.json();
      setListings((prev) => prev.map((p) => (p.id === product.id ? updated : p)));
      onProductChange();
      if (onRefreshProducts) {
        onRefreshProducts();
      }
    } catch (err: any) {
      alert(err.message || 'Lỗi cập nhật');
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa tin đăng này không?')) return;
    setActionId(id);
    const token = localStorage.getItem('tnu_access_token');
    try {
      const res = await fetch(`${API_URL}/api/products/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) throw new Error('Không thể xóa tin đăng');
      setListings((prev) => prev.filter((p) => p.id !== id));
      onProductChange();
    } catch (err: any) {
      alert(err.message || 'Lỗi xóa tin');
    } finally {
      setActionId(null);
    }
  };

  const handleSendAppeal = async (productId: string, reason: string) => {
    if (reason.trim().length < 10) {
      alert('Vui lòng nhập giải trình tối thiểu 10 ký tự');
      return;
    }
    setAppealSubmittingId(productId);
    const token = localStorage.getItem('tnu_access_token');
    try {
      const res = await fetch(`${API_URL}/api/products/${productId}/appeal`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reason }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Không thể gửi giải trình');
      }
      setAppealFormOpenId(null);
      setAppealText('');
      await fetchMyListings();
    } catch (err: any) {
      alert(err.message || 'Lỗi gửi giải trình');
    } finally {
      setAppealSubmittingId(null);
    }
  };

  if (!isOpen) return null;

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(price);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl border border-slate-200 animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 bg-emerald-100 text-emerald-700 rounded-xl flex items-center justify-center font-bold">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-slate-900">Tin đăng của tôi</h3>
              <p className="text-xs text-slate-500">Quản lý các sản phẩm bạn đã đăng bán trên Chợ Đồ Cũ TNU</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 max-h-[70vh] overflow-y-auto space-y-4">
          {loading && (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
              <p className="text-xs text-slate-500">Đang tải tin đăng của bạn...</p>
            </div>
          )}

          {error && !loading && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center space-y-2">
              <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
              <p className="text-sm text-red-700 font-medium">{error}</p>
              <button
                onClick={fetchMyListings}
                className="bg-red-600 text-white px-4 py-1.5 rounded-xl text-xs font-bold"
              >
                Thử lại
              </button>
            </div>
          )}

          {!loading && !error && listings.length === 0 && (
            <div className="text-center py-12 space-y-3">
              <div className="w-16 h-16 bg-slate-100 text-slate-400 rounded-2xl mx-auto flex items-center justify-center">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <h4 className="font-bold text-slate-800 text-base">Bạn chưa đăng bán sản phẩm nào</h4>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Hãy sử dụng tính năng "Đăng tin AI" để đăng bán đồ cũ nhanh chóng cho sinh viên TNU.
              </p>
            </div>
          )}

          {!loading && !error && listings.length > 0 && (
            <div className="space-y-3">
              {listings.map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-3 shadow-sm hover:border-emerald-300 transition-all"
                >
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                    <img
                      src={item.images?.[0] || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=200'}
                      alt={item.title}
                      className="w-16 h-16 rounded-xl object-cover border border-slate-100 shrink-0"
                    />
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs bg-emerald-50 text-emerald-800 font-bold px-2 py-0.5 rounded-md border border-emerald-200">
                          {item.category}
                        </span>
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-md border ${getProductStatusBadgeClass(item.status)}`}
                        >
                          {item.status}
                        </span>

                        {((item as any).moderationStatus === 'flagged' || (item as any).moderationStatus === 'hidden') && (
                          <div className="w-full mt-2 space-y-2">
                            <div>
                              <span className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded-md ${(item as any).moderationStatus === 'flagged' ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-red-100 text-red-800 border border-red-300'}`}>
                                {(item as any).moderationStatus === 'flagged' ? '⚠️ AI gắn cờ — Chờ duyệt' : '🚫 Đã bị ẩn do vi phạm'}
                              </span>
                              {(item as any).moderationReason && (
                                <p className="text-[11px] text-slate-700 mt-1 font-medium">
                                  Lý do: <span className="text-red-600 font-semibold">{(item as any).moderationReason}</span>
                                </p>
                              )}
                              <p className="text-[10px] text-slate-500 mt-0.5 italic">
                                Nếu bạn cho rằng đây là nhầm lẫn, hãy gửi giải trình hoặc liên hệ QTV qua admin@tnu.edu.vn
                              </p>
                            </div>

                            {/* Appeal Status / Feedback */}
                            {((item as any).appealStatus === 'pending') ? (
                              <div className="bg-blue-50 border border-blue-200 rounded-xl p-2.5 text-xs text-blue-900 space-y-1">
                                <span className="font-bold block">Đã gửi kháng cáo — Đang chờ QTV xem xét</span>
                                {(item as any).appealReason && (
                                  <p className="text-[11px] text-blue-700">Nội dung giải trình: {(item as any).appealReason}</p>
                                )}
                              </div>
                            ) : null}

                            {(item as any).appealNote && (
                              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 space-y-1">
                                <span className="font-bold block text-emerald-800">Phản hồi từ QTV:</span>
                                <p className="text-[11px]">{(item as any).appealNote}</p>
                              </div>
                            )}

                            {/* Appeal Form or Button */}
                            {((item as any).appealStatus !== 'pending') && (
                              <div>
                                {appealFormOpenId !== item.id ? (
                                  <button
                                    onClick={() => {
                                      setAppealFormOpenId(item.id);
                                      setAppealText('');
                                    }}
                                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 transition-colors"
                                  >
                                    Gửi kháng cáo / Giải trình
                                  </button>
                                ) : (
                                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-bold text-slate-800">Gửi giải trình kháng cáo</span>
                                      <button
                                        onClick={() => setAppealFormOpenId(null)}
                                        className="text-slate-400 hover:text-slate-600 text-xs"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                    <textarea
                                      value={appealText}
                                      onChange={(e) => setAppealText(e.target.value)}
                                      placeholder="Nhập giải trình lý do (tối thiểu 10 ký tự)..."
                                      rows={2}
                                      className="w-full text-xs bg-white border border-slate-200 rounded-xl p-2 text-slate-800 focus:outline-none focus:border-emerald-500 resize-none"
                                    />
                                    <div className="flex justify-between items-center">
                                      <span className={`text-[10px] ${appealText.trim().length < 10 ? 'text-red-500' : 'text-emerald-600'}`}>
                                        {appealText.trim().length < 10 ? `Cần tối thiểu 10 ký tự (${appealText.trim().length}/10)` : '✓ Hợp lệ'}
                                      </span>
                                      <button
                                        disabled={appealSubmittingId === item.id || appealText.trim().length < 10}
                                        onClick={() => handleSendAppeal(item.id, appealText)}
                                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition"
                                      >
                                        {appealSubmittingId === item.id ? 'Đang gửi...' : 'Gửi giải trình'}
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      <h4 className="font-bold text-slate-900 text-sm line-clamp-1 break-words">{item.title}</h4>
                      <div className="flex items-center gap-3 text-xs text-slate-500 font-medium">
                        <span className="text-emerald-700 font-extrabold">{formatPrice(item.price)}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          {item.campus}
                        </span>
                      </div>
                    </div>
                  </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                      <button
                        type="button"
                        disabled={actionId === item.id || isUpdating}
                        onClick={() => handleOpenEdit(item)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 ${
                          editingProductId === item.id
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-700'
                        }`}
                        title="Sửa tin đăng"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Sửa tin</span>
                      </button>

                      <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 gap-0.5">
                        {actionId === item.id && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 mx-1.5" />
                        )}
                        {PRODUCT_STATUS_OPTIONS.map((statusOption) => {
                          const isCurrent = item.status === statusOption;
                          const activeClass =
                            statusOption === 'Đang bán'
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : statusOption === 'Đã giữ chỗ'
                                ? 'bg-amber-500 text-white shadow-xs'
                                : 'bg-slate-600 text-white shadow-xs';
                          return (
                            <button
                              key={statusOption}
                              type="button"
                              disabled={actionId === item.id}
                              onClick={() => handleChangeStatus(item, statusOption)}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all whitespace-nowrap ${
                                isCurrent
                                  ? activeClass
                                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
                              }`}
                            >
                              {statusOption}
                            </button>
                          );
                        })}
                      </div>

                      <button
                        disabled={actionId === item.id}
                        onClick={() => handleDelete(item.id)}
                        className="p-2 text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl transition-colors"
                        title="Xóa tin đăng"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Compact Edit Form */}
                  {editingProductId === item.id && (
                    <form
                      onSubmit={(e) => handleSaveEdit(e, item.id)}
                      className="mt-1 pt-3 border-t border-slate-100 bg-slate-50/80 rounded-xl p-3.5 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800">Chỉnh sửa thông tin tin đăng</span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProductId(null);
                            setEditError(null);
                          }}
                          className="text-xs text-slate-400 hover:text-slate-600"
                        >
                          Đóng
                        </button>
                      </div>

                      {editError && (
                        <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                          <span>{editError}</span>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="sm:col-span-2 space-y-1">
                          <label className="text-[11px] font-bold text-slate-700">Tiêu đề *</label>
                          <input
                            type="text"
                            required
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            placeholder="Nhập tiêu đề sản phẩm"
                            className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-slate-700">Giá bán (VNĐ) *</label>
                          <input
                            type="number"
                            required
                            min={1000}
                            max={500000000}
                            value={editPrice}
                            onChange={(e) => setEditPrice(e.target.value === '' ? '' : Number(e.target.value))}
                            placeholder="1000 - 500000000"
                            className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-slate-700">Tình trạng</label>
                          <input
                            type="text"
                            value={editCondition}
                            onChange={(e) => setEditCondition(e.target.value)}
                            placeholder="vd: Mới 90%, ít sử dụng"
                            className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-slate-700">Danh mục</label>
                          <select
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value)}
                            className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                          >
                            {editCategory && !categoryOptions.includes(editCategory) && (
                              <option value={editCategory}>{editCategory}</option>
                            )}
                            {categoryOptions.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-slate-700">Trường Đại học (Campus)</label>
                          <select
                            value={editCampus}
                            onChange={(e) => setEditCampus(e.target.value)}
                            className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                          >
                            {editCampus && !campusOptions.includes(editCampus) && (
                              <option value={editCampus}>{editCampus}</option>
                            )}
                            {campusOptions.map((campusName) => (
                              <option key={campusName} value={campusName}>
                                {campusName}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-slate-700">SĐT liên hệ</label>
                          <input
                            type="tel"
                            value={editPhone}
                            onChange={(e) => setEditPhone(e.target.value)}
                            placeholder="vd: 0987654321"
                            className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                          />
                        </div>

                        <div className="sm:col-span-2 space-y-1">
                          <label className="text-[11px] font-bold text-slate-700">Mô tả</label>
                          <textarea
                            rows={2}
                            value={editDescription}
                            onChange={(e) => setEditDescription(e.target.value)}
                            placeholder="Mô tả chi tiết tình trạng, phụ kiện kèm theo..."
                            className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-emerald-500 resize-none"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => {
                            setEditingProductId(null);
                            setEditError(null);
                          }}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 transition-colors"
                        >
                          Hủy
                        </button>
                        <button
                          type="submit"
                          disabled={isUpdating}
                          className="px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition-colors flex items-center gap-1.5 shadow-xs"
                        >
                          {isUpdating ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Đang lưu...</span>
                            </>
                          ) : (
                            <>
                              <Save className="w-3.5 h-3.5" />
                              <span>Lưu thay đổi</span>
                            </>
                          )}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Buyer Selection Modal when marking as "Đã bán" */}
      {completingProduct && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-emerald-50/50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Handshake className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">Xác nhận người mua</h4>
                  <p className="text-[11px] text-slate-500 line-clamp-1">
                    {completingProduct.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={confirmingComplete}
                onClick={() => setCompletingProduct(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 max-h-[60vh] overflow-y-auto">
              <p className="text-xs text-slate-600 leading-relaxed">
                Chọn sinh viên đã nhắn tin hỏi mua để họ có thể gửi đánh giá uy tín (1–5 sao) cho bạn sau giao dịch:
              </p>

              {loadingBuyers && (
                <div className="flex items-center justify-center py-6 gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                  <span>Đang tải danh sách người đã nhắn tin...</span>
                </div>
              )}

              {buyersError && (
                <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{buyersError}</span>
                </div>
              )}

              {!loadingBuyers && (
                <div className="space-y-2">
                  {potentialBuyers.map((buyer) => {
                    const checked = selectedBuyerId === buyer.id;
                    return (
                      <label
                        key={buyer.id}
                        className={`flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                          checked
                            ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/20'
                            : 'bg-white border-slate-200 hover:border-emerald-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="selectedBuyer"
                          value={buyer.id}
                          checked={checked}
                          onChange={() => setSelectedBuyerId(buyer.id)}
                          className="accent-emerald-600 w-4 h-4 shrink-0"
                        />
                        {buyer.avatar ? (
                          <img
                            src={buyer.avatar}
                            alt={buyer.fullName}
                            className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                            {buyer.fullName.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="font-bold text-xs text-slate-900 truncate">
                              {buyer.fullName}
                            </span>
                            {buyer.isVerified && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 truncate">
                            {buyer.university || 'Sinh viên TNU'}
                          </p>
                        </div>
                      </label>
                    );
                  })}

                  {potentialBuyers.length === 0 && !buyersError && (
                    <p className="text-xs text-slate-500 italic bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
                      Chưa có ai nhắn tin hỏi mua sản phẩm này trên hệ thống.
                    </p>
                  )}

                  {/* Option: Sold outside system */}
                  <label
                    className={`flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                      selectedBuyerId === ''
                        ? 'bg-slate-100 border-slate-500 ring-2 ring-slate-400/20'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="selectedBuyer"
                      value=""
                      checked={selectedBuyerId === ''}
                      onChange={() => setSelectedBuyerId('')}
                      className="accent-slate-700 w-4 h-4 shrink-0"
                    />
                    <div className="w-9 h-9 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center shrink-0">
                      <UserX className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="font-bold text-xs text-slate-800 block">
                        Bán ngoài hệ thống / Không chọn
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Chuyển tin sang Đã bán mà không gắn người mua
                      </span>
                    </div>
                  </label>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={confirmingComplete}
                onClick={() => setCompletingProduct(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 transition-colors"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={confirmingComplete || loadingBuyers}
                onClick={handleConfirmComplete}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition-colors flex items-center gap-1.5 shadow-xs"
              >
                {confirmingComplete && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Xác nhận Đã bán</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
