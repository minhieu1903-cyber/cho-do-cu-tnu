import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { Socket } from 'socket.io-client';
import {
  X,
  Send,
  ImagePlus,
  ArrowLeft,
  CheckCircle2,
  CheckCheck,
  Check,
  Loader2,
  MessageSquare,
  Handshake,
  Star,
  AlertCircle,
  ShieldCheck,
  ZoomIn,
  Package,
  Bookmark,
} from 'lucide-react';
import type {
  ChatConversation,
  ChatMessage,
  ProductReviewStatusResponse,
  ReviewItem,
} from '../types';
import { API_URL } from '../config';
import { compressImage } from '../utils/imageCompress';
import { getProductStatusBadgeClass } from '../constants/tnu';

interface ChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any | null;
  socket: Socket | null;
  conversations: ChatConversation[];
  loadingConversations: boolean;
  activeConversationId: string | null;
  onSelectConversation: (conversationId: string | null) => void;
  onRefreshConversations: () => Promise<void>;
  onUpdateConversation: (conv: ChatConversation) => void;
  onMarkConversationRead: (conversationId: string) => void;
  onProductUpdated: () => void;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=200';

const RATING_LABELS: Record<number, string> = {
  1: 'Rất tệ',
  2: 'Không hài lòng',
  3: 'Bình thường',
  4: 'Hài lòng',
  5: 'Rất uy tín',
};

function formatPrice(price: number): string {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
    Number(price || 0),
  );
}

function formatTimeShort(dateStr?: string | null): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const isSameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isSameDay) {
    return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

function formatMessageTime(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

export const ChatModal: React.FC<ChatModalProps> = ({
  isOpen,
  onClose,
  user,
  socket,
  conversations,
  loadingConversations,
  activeConversationId,
  onSelectConversation,
  onRefreshConversations,
  onUpdateConversation,
  onMarkConversationRead,
  onProductUpdated,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);

  const [draft, setDraft] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Mobile view switch: 'list' or 'chat'
  const [mobileShowChat, setMobileShowChat] = useState(false);

  // Deal completion & reservation state
  const [completing, setCompleting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Review state
  const [reviewStatus, setReviewStatus] = useState<ProductReviewStatusResponse | null>(null);
  const [loadingReviewStatus, setLoadingReviewStatus] = useState(false);
  const [isReviewFormOpen, setIsReviewFormOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewHover, setReviewHover] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) || null;

  const currentUserId = user?.id ? String(user.id) : '';
  const isSeller = Boolean(
    activeConversation && currentUserId && String(activeConversation.sellerId) === currentUserId,
  );
  const isBuyer = Boolean(
    activeConversation && currentUserId && String(activeConversation.buyerId) === currentUserId,
  );
  const isConfirmedBuyer = Boolean(
    isBuyer &&
      activeConversation?.product &&
      activeConversation.product.status === 'Đã bán' &&
      activeConversation.product.buyerId &&
      String(activeConversation.product.buyerId) === currentUserId,
  );
  const isProductHidden = Boolean(
    activeConversation?.product?.moderationStatus &&
      activeConversation.product.moderationStatus !== 'approved',
  );
  const canCompleteDeal = Boolean(
    isSeller &&
      activeConversation?.product &&
      activeConversation.product.status !== 'Đã bán' &&
      activeConversation.otherUser,
  );

  const clearPendingImage = useCallback(() => {
    setImageFile(null);
    setImagePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, []);

  // Reset local state on user change / logout
  useEffect(() => {
    setMessages([]);
    setDraft('');
    clearPendingImage();
    setSendError(null);
    setMessagesError(null);
    setActionNotice(null);
    setReviewStatus(null);
    setIsReviewFormOpen(false);
    setLightboxUrl(null);
  }, [currentUserId, clearPendingImage]);

  // Revoke preview URL on unmount
  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  // Refresh conversations list when modal opens
  useEffect(() => {
    if (isOpen && user?.id) {
      onRefreshConversations();
    }
  }, [isOpen, user?.id, onRefreshConversations]);

  // Sync mobile view when opening directly to a conversation
  useEffect(() => {
    if (isOpen && activeConversationId) {
      setMobileShowChat(true);
    } else if (!isOpen) {
      setMobileShowChat(false);
      setIsReviewFormOpen(false);
      setLightboxUrl(null);
    }
  }, [isOpen, activeConversationId]);

  // Fetch messages for active conversation
  const fetchMessages = useCallback(async (conversationId: string) => {
    const token = localStorage.getItem('tnu_access_token');
    if (!token) return;
    setLoadingMessages(true);
    setMessagesError(null);
    try {
      const res = await fetch(`${API_URL}/api/chat/conversations/${conversationId}/messages`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.message || 'Không thể tải lịch sử tin nhắn');
      }
      const data: ChatMessage[] = await res.json();
      setMessages(Array.isArray(data) ? data : []);
      onMarkConversationRead(conversationId);
    } catch (err: any) {
      setMessagesError(err?.message || 'Lỗi kết nối khi tải tin nhắn');
    } finally {
      setLoadingMessages(false);
    }
  }, [onMarkConversationRead]);

  useEffect(() => {
    setSendError(null);
    setActionNotice(null);
    setIsReviewFormOpen(false);
    clearPendingImage();
    setDraft('');

    if (isOpen && activeConversationId && currentUserId) {
      fetchMessages(activeConversationId);
    } else {
      setMessages([]);
    }
  }, [isOpen, activeConversationId, currentUserId, fetchMessages, clearPendingImage]);

  // Fetch review status for active product when sold
  useEffect(() => {
    const productId = activeConversation?.product?.id;
    const isSold = activeConversation?.product?.status === 'Đã bán';
    const token = localStorage.getItem('tnu_access_token');

    if (!isOpen || !productId || !isSold || !token || !currentUserId) {
      setReviewStatus(null);
      return;
    }

    let cancelled = false;
    setLoadingReviewStatus(true);
    fetch(`${API_URL}/api/reviews/product/${productId}`, {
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
      })
      .finally(() => {
        if (!cancelled) setLoadingReviewStatus(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    activeConversation?.product?.id,
    activeConversation?.product?.status,
    activeConversation?.product?.buyerId,
    currentUserId,
  ]);

  // Join / leave room and listen to socket events for active conversation
  useEffect(() => {
    if (!socket || !isOpen || !activeConversationId || !currentUserId) return;

    const joinRoom = () => {
      socket.emit('join_conversation', { conversationId: activeConversationId });
      socket.emit('mark_read', { conversationId: activeConversationId });
    };

    if (socket.connected) {
      joinRoom();
    }
    socket.on('connect', joinRoom);

    const handleNewMessage = (incoming: ChatMessage) => {
      if (incoming.conversationId !== activeConversationId) return;
      setMessages((prev) => {
        if (prev.some((m) => m.id === incoming.id)) return prev;
        return [...prev, incoming];
      });
      if (String(incoming.senderId) !== currentUserId) {
        socket.emit('mark_read', { conversationId: activeConversationId });
        onMarkConversationRead(activeConversationId);
      }
    };

    const handleMessagesRead = (payload: {
      conversationId: string;
      readerId: string;
      readAt?: string;
    }) => {
      if (payload.conversationId !== activeConversationId) return;
      if (String(payload.readerId) !== currentUserId) {
        setMessages((prev) =>
          prev.map((m) =>
            String(m.senderId) === currentUserId ? { ...m, isRead: true } : m,
          ),
        );
      } else {
        onMarkConversationRead(activeConversationId);
      }
    };

    socket.on('new_message', handleNewMessage);
    socket.on('messages_read', handleMessagesRead);

    return () => {
      socket.off('connect', joinRoom);
      socket.off('new_message', handleNewMessage);
      socket.off('messages_read', handleMessagesRead);
      socket.emit('leave_conversation', { conversationId: activeConversationId });
    };
  }, [socket, isOpen, activeConversationId, currentUserId, onMarkConversationRead]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeConversationId]);

  if (!isOpen || !user) return null;

  const handleSelectConv = (convId: string) => {
    onSelectConversation(convId);
    setMobileShowChat(true);
  };

  const handlePickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setSendError(null);
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setSendError('Chỉ chấp nhận ảnh định dạng JPG, PNG hoặc WEBP.');
      return;
    }

    setCompressing(true);
    try {
      const processed = await compressImage(file, 1280, 0.8);
      if (processed.size > MAX_IMAGE_BYTES) {
        setSendError('Ảnh vượt quá giới hạn tối đa 5MB. Vui lòng chọn ảnh nhẹ hơn.');
        return;
      }
      const nextUrl = URL.createObjectURL(processed);
      clearPendingImage();
      setImageFile(processed);
      setImagePreview(nextUrl);
    } catch {
      setSendError('Không thể xử lý tệp ảnh vừa chọn.');
    } finally {
      setCompressing(false);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeConversationId || sending || compressing) return;

    const trimmed = draft.trim();
    if (!trimmed && !imageFile) return;

    const token = localStorage.getItem('tnu_access_token');
    if (!token) {
      setSendError('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
      return;
    }

    setSending(true);
    setSendError(null);
    try {
      const formData = new FormData();
      if (trimmed) formData.append('content', trimmed);
      if (imageFile) formData.append('image', imageFile);

      const res = await fetch(
        `${API_URL}/api/chat/conversations/${activeConversationId}/messages`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        },
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Gửi tin nhắn thất bại');
      }

      const created: ChatMessage = data;
      setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
      setDraft('');
      clearPendingImage();
    } catch (err: any) {
      setSendError(err?.message || 'Lỗi kết nối khi gửi tin nhắn');
    } finally {
      setSending(false);
    }
  };

  const handleToggleReserve = async () => {
    if (!activeConversation?.product || !activeConversation.otherUser || updatingStatus || completing || isProductHidden) return;
    const isCurrentlyReserved = activeConversation.product.status === 'Đã giữ chỗ';
    const nextStatus = isCurrentlyReserved ? 'Đang bán' : 'Đã giữ chỗ';
    const nextBuyerId = isCurrentlyReserved ? null : activeConversation.otherUser.id;

    const token = localStorage.getItem('tnu_access_token');
    if (!token) return;

    setUpdatingStatus(true);
    setActionNotice(null);
    try {
      const res = await fetch(
        `${API_URL}/api/products/${activeConversation.product.id}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status: nextStatus, buyerId: nextBuyerId }),
        },
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Không thể cập nhật trạng thái tin đăng');
      }

      onUpdateConversation({
        ...activeConversation,
        product: {
          ...activeConversation.product,
          status: nextStatus,
          buyerId: nextBuyerId,
        },
      });
      onProductUpdated();
      setActionNotice({
        type: 'success',
        text: isCurrentlyReserved
          ? 'Đã hủy giữ chỗ, tin đăng quay lại trạng thái "Đang bán".'
          : `Đã giữ chỗ cho ${activeConversation.otherUser.fullName}!`,
      });
    } catch (err: any) {
      setActionNotice({
        type: 'error',
        text: err?.message || 'Lỗi khi cập nhật trạng thái',
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleCompleteDeal = async () => {
    if (!activeConversation?.product || !activeConversation.otherUser || completing || isProductHidden) return;
    const confirmed = window.confirm(
      `Xác nhận chốt bán "${activeConversation.product.title}" cho ${activeConversation.otherUser.fullName}? Sau khi chốt, sản phẩm sẽ chuyển sang trạng thái "Đã bán" và người mua có thể gửi đánh giá uy tín.`,
    );
    if (!confirmed) return;

    const token = localStorage.getItem('tnu_access_token');
    if (!token) return;

    setCompleting(true);
    setActionNotice(null);
    try {
      const res = await fetch(
        `${API_URL}/api/products/${activeConversation.product.id}/complete`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ buyerId: activeConversation.otherUser.id }),
        },
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Không thể chốt giao dịch');
      }

      onUpdateConversation({
        ...activeConversation,
        product: {
          ...activeConversation.product,
          status: 'Đã bán',
          buyerId: activeConversation.otherUser.id,
        },
      });
      onProductUpdated();
      setActionNotice({
        type: 'success',
        text: `Đã chốt bán cho ${activeConversation.otherUser.fullName}!`,
      });
    } catch (err: any) {
      setActionNotice({
        type: 'error',
        text: err?.message || 'Lỗi khi chốt giao dịch',
      });
    } finally {
      setCompleting(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConversation?.product || submittingReview) return;
    const token = localStorage.getItem('tnu_access_token');
    if (!token) return;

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
          productId: activeConversation.product.id,
          rating: reviewRating,
          comment: reviewComment.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Không thể gửi đánh giá');
      }
      const createdReview: ReviewItem = data;
      setReviewStatus({ canReview: false, existingReview: createdReview });
      setIsReviewFormOpen(false);
      setReviewComment('');
      onProductUpdated();
      setActionNotice({
        type: 'success',
        text: 'Cảm ơn bạn đã gửi đánh giá uy tín cho người bán!',
      });
    } catch (err: any) {
      setReviewError(err?.message || 'Lỗi kết nối khi gửi đánh giá');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4">
      <div className="bg-white sm:rounded-2xl w-full max-w-5xl h-full sm:h-[85vh] max-h-[820px] overflow-hidden shadow-2xl border border-slate-200 flex flex-col">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-slate-200/80 bg-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 bg-emerald-50 text-emerald-700 border border-emerald-200/60 rounded-xl flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h2 className="font-semibold text-slate-900 text-base leading-tight truncate">
                Tin nhắn trao đổi
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                Nhắn tin trực tiếp 1–1 với sinh viên TNU theo thời gian thực
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors shrink-0"
            aria-label="Đóng khung chat"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Compact Safety Note */}
        <div className="px-4 sm:px-5 py-2 bg-amber-50/80 border-b border-amber-200/70 text-[11px] text-amber-900 flex items-center gap-2 shrink-0">
          <ShieldCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" strokeWidth={1.75} />
          <span className="leading-snug">
            Ưu tiên kiểm tra hàng và giao dịch trực tiếp tại khuôn viên trường / KTX / khu trọ TNU, không chuyển khoản cọc trước
          </span>
        </div>

        {/* 2-Column Body */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Left Column: Conversation List */}
          <aside
            className={`w-full md:w-80 lg:w-[340px] border-r border-slate-200 bg-slate-50/70 flex flex-col min-h-0 shrink-0 ${
              mobileShowChat ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="px-4 py-2.5 border-b border-slate-200/80 bg-white/80 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Hội thoại ({conversations.length})
              </span>
              {loadingConversations && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
              )}
            </div>

            <div className="flex-1 overflow-y-auto scrollbar-thin divide-y divide-slate-200/60">
              {!loadingConversations && conversations.length === 0 && (
                <div className="flex flex-col items-center justify-center text-center p-8 h-full space-y-2.5">
                  <div className="w-14 h-14 rounded-2xl bg-slate-200/70 text-slate-400 flex items-center justify-center">
                    <MessageSquare className="w-7 h-7" />
                  </div>
                  <p className="text-sm font-bold text-slate-700">Chưa có cuộc trò chuyện nào</p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Mở một sản phẩm bạn quan tâm và bấm &ldquo;Nhắn tin trực tiếp&rdquo; để bắt đầu trao đổi.
                  </p>
                </div>
              )}

              {conversations.map((conv) => {
                const isActive = conv.id === activeConversationId;
                const otherName = conv.otherUser?.fullName || 'Người dùng TNU';
                const otherInitial = otherName.charAt(0).toUpperCase();
                const productThumb = conv.product?.images?.[0] || FALLBACK_IMAGE;
                const previewText =
                  conv.lastMessageText ||
                  conv.lastMessage?.content ||
                  (conv.lastMessage?.imageUrl ? '[Hình ảnh]' : 'Bắt đầu cuộc trò chuyện...');
                const timeText = formatTimeShort(
                  conv.lastMessageAt || conv.updatedAt || conv.createdAt,
                );

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConv(conv.id)}
                    className={`w-full text-left px-3.5 py-3 flex items-start gap-3 transition-colors ${
                      isActive
                        ? 'bg-emerald-50/90 border-l-4 border-l-emerald-600 pl-2.5'
                        : 'hover:bg-white'
                    }`}
                  >
                    {/* Avatar + Product mini badge */}
                    <div className="relative shrink-0">
                      {conv.otherUser?.avatar ? (
                        <img
                          src={conv.otherUser.avatar}
                          alt={otherName}
                          className="w-11 h-11 rounded-full object-cover border border-slate-200"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-sm">
                          {otherInitial}
                        </div>
                      )}
                      {conv.product && (
                        <img
                          src={productThumb}
                          alt={conv.product.title}
                          className="w-5 h-5 rounded-md object-cover border border-white shadow-sm absolute -bottom-0.5 -right-0.5"
                        />
                      )}
                    </div>

                    {/* Text summary */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="font-bold text-sm text-slate-900 truncate">
                            {otherName}
                          </span>
                          {conv.otherUser?.isVerified && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400 shrink-0">{timeText}</span>
                      </div>

                      {conv.product && (
                        <p className="text-[11px] font-semibold text-emerald-700 truncate mt-0.5">
                          {conv.product.title}
                        </p>
                      )}

                      <div className="flex items-center justify-between gap-2 mt-1">
                        <p
                          className={`text-xs truncate ${
                            conv.unreadCount > 0
                              ? 'font-bold text-slate-900'
                              : 'text-slate-500'
                          }`}
                        >
                          {previewText}
                        </p>
                        {conv.unreadCount > 0 && (
                          <span className="bg-red-500 text-white text-[10px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center shrink-0">
                            {conv.unreadCount > 99 ? '99+' : conv.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Column: Active Chat Thread */}
          <section
            className={`flex-1 flex flex-col min-w-0 min-h-0 bg-white ${
              mobileShowChat ? 'flex' : 'hidden md:flex'
            }`}
          >
            {!activeConversation ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-slate-50/40 space-y-3">
                <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                  <MessageSquare className="w-8 h-8" />
                </div>
                <h3 className="font-bold text-slate-800 text-base">
                  Chọn một hội thoại để bắt đầu
                </h3>
                <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                  Trao đổi tình trạng sản phẩm, hẹn địa điểm giao dịch an toàn tại cụm Đại học Thái Nguyên và xác nhận chốt đơn ngay trong khung chat.
                </p>
              </div>
            ) : (
              <>
                {/* Partner Header */}
                <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-white shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileShowChat(false)}
                      className="md:hidden p-1.5 -ml-1 text-slate-600 hover:bg-slate-100 rounded-lg"
                      aria-label="Quay lại danh sách hội thoại"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                    {activeConversation.otherUser?.avatar ? (
                      <img
                        src={activeConversation.otherUser.avatar}
                        alt={activeConversation.otherUser.fullName}
                        className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-xs shrink-0">
                        {(activeConversation.otherUser?.fullName || 'U').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <h3 className="font-bold text-sm text-slate-900 truncate">
                          {activeConversation.otherUser?.fullName || 'Người dùng TNU'}
                        </h3>
                        {activeConversation.otherUser?.isVerified && (
                          <span title="Sinh viên TNU đã xác thực" className="inline-flex">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {isSeller ? 'Người hỏi mua' : 'Người bán'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Pinned Product Card + Deal / Review Action */}
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 shrink-0 space-y-2">
                  {activeConversation.product ? (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white border border-slate-200 rounded-2xl p-2.5 shadow-2xs">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={activeConversation.product.images?.[0] || FALLBACK_IMAGE}
                          alt={activeConversation.product.title}
                          className="w-12 h-12 rounded-xl object-cover border border-slate-100 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${getProductStatusBadgeClass(
                                activeConversation.product.status,
                              )}`}
                            >
                              {activeConversation.product.status}
                            </span>
                            {isProductHidden && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md border bg-rose-50 text-rose-700 border-rose-200">
                                <AlertCircle className="w-3 h-3 shrink-0" />
                                Tin đăng đang bị tạm ẩn
                              </span>
                            )}
                            <span className="text-xs font-extrabold text-emerald-700">
                              {formatPrice(activeConversation.product.price)}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-slate-900 truncate mt-0.5">
                            {activeConversation.product.title}
                          </p>
                        </div>
                      </div>

                      {/* Deal / Review Actions */}
                      <div className="flex items-center gap-2 shrink-0 justify-end flex-wrap">
                        {canCompleteDeal && (
                          <>
                            <button
                              type="button"
                              disabled={updatingStatus || completing || isProductHidden}
                              onClick={handleToggleReserve}
                              title={
                                isProductHidden
                                  ? 'Không thể đổi trạng thái khi tin đăng đang bị tạm ẩn'
                                  : undefined
                              }
                              className={`inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-bold px-3 py-2 rounded-xl border transition-colors ${
                                activeConversation.product.status === 'Đã giữ chỗ'
                                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                                  : 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200'
                              }`}
                            >
                              {updatingStatus ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Bookmark className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {activeConversation.product.status === 'Đã giữ chỗ'
                                  ? 'Hủy giữ chỗ'
                                  : 'Giữ chỗ'}
                              </span>
                            </button>
                            <button
                              type="button"
                              disabled={completing || updatingStatus || isProductHidden}
                              onClick={handleCompleteDeal}
                              title={
                                isProductHidden
                                  ? 'Không thể chốt bán khi tin đăng đang bị tạm ẩn'
                                  : undefined
                              }
                              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold px-3 py-2 rounded-xl shadow-xs transition-colors"
                            >
                              {completing ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Handshake className="w-3.5 h-3.5" />
                              )}
                              <span>Chốt bán</span>
                            </button>
                          </>
                        )}

                        {isSeller &&
                          activeConversation.product.status === 'Đã bán' &&
                          activeConversation.product.buyerId === activeConversation.otherUser?.id && (
                            <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold px-2.5 py-1.5 rounded-xl">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              Đã chốt bán cho người này
                            </span>
                          )}

                        {isConfirmedBuyer && (
                          <>
                            {loadingReviewStatus ? (
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 px-2">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              </span>
                            ) : reviewStatus?.existingReview ? (
                              <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold px-2.5 py-1.5 rounded-xl">
                                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                                Đã đánh giá {reviewStatus.existingReview.rating}/5
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewError(null);
                                  setReviewRating(5);
                                  setIsReviewFormOpen((prev) => !prev);
                                }}
                                className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-3 py-2 rounded-xl shadow-xs transition-colors"
                              >
                                <Star className="w-3.5 h-3.5 fill-current" />
                                <span>Đánh giá người bán</span>
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-slate-500 bg-white border border-slate-200 rounded-xl px-3 py-2">
                      <Package className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>Sản phẩm liên quan đến hội thoại này không còn tồn tại.</span>
                    </div>
                  )}

                  {/* Inline Review Form */}
                  {isReviewFormOpen && isConfirmedBuyer && !reviewStatus?.existingReview && (
                    <form
                      onSubmit={handleSubmitReview}
                      className="bg-amber-50/70 border border-amber-200 rounded-2xl p-3 space-y-2.5 animate-in fade-in duration-150"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-amber-900">
                          Đánh giá uy tín người bán ({activeConversation.otherUser?.fullName})
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsReviewFormOpen(false)}
                          className="text-xs text-slate-500 hover:text-slate-700 font-semibold"
                        >
                          Đóng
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
                                    filled
                                      ? 'fill-amber-400 text-amber-400'
                                      : 'text-slate-300'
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
                        placeholder="Chia sẻ trải nghiệm giao dịch (sản phẩm đúng mô tả, giao đúng hẹn...)"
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
                          className="inline-flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-1.5 rounded-xl transition-colors"
                        >
                          {submittingReview && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>Gửi đánh giá</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {actionNotice && (
                    <div
                      className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 border ${
                        actionNotice.type === 'success'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-red-50 border-red-200 text-red-700'
                      }`}
                    >
                      <span>{actionNotice.text}</span>
                      <button
                        type="button"
                        onClick={() => setActionNotice(null)}
                        className="opacity-60 hover:opacity-100"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Messages Feed */}
                <div className="flex-1 overflow-y-auto scrollbar-thin px-4 py-4 space-y-3 bg-slate-50/50">
                  {loadingMessages && (
                    <div className="flex flex-col items-center justify-center py-12 gap-2">
                      <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
                      <span className="text-xs text-slate-500">Đang tải tin nhắn...</span>
                    </div>
                  )}

                  {messagesError && !loadingMessages && (
                    <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl p-3 flex items-center justify-between gap-2">
                      <span>{messagesError}</span>
                      <button
                        type="button"
                        onClick={() => fetchMessages(activeConversation.id)}
                        className="font-bold underline shrink-0"
                      >
                        Thử lại
                      </button>
                    </div>
                  )}

                  {!loadingMessages && !messagesError && messages.length === 0 && (
                    <div className="text-center py-10">
                      <span className="inline-flex items-center gap-1.5 bg-white border border-slate-200 text-slate-500 text-xs px-4 py-2 rounded-full shadow-2xs">
                        <MessageSquare className="w-3.5 h-3.5 text-emerald-600" strokeWidth={1.75} />
                        <span>Hãy gửi lời chào để bắt đầu trao đổi về sản phẩm này</span>
                      </span>
                    </div>
                  )}

                  {!loadingMessages &&
                    messages.map((msg) => {
                      const isMine = String(msg.senderId) === currentUserId;
                      return (
                        <div
                          key={msg.id}
                          className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[78%] sm:max-w-[70%] rounded-2xl px-3.5 py-2 shadow-2xs space-y-1.5 ${
                              isMine
                                ? 'bg-emerald-600 text-white rounded-br-sm'
                                : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                            }`}
                          >
                            {msg.imageUrl && (
                              <button
                                type="button"
                                onClick={() => setLightboxUrl(msg.imageUrl)}
                                className="block relative group rounded-xl overflow-hidden max-w-full"
                                title="Bấm để phóng to ảnh"
                              >
                                <img
                                  src={msg.imageUrl}
                                  alt="Ảnh đính kèm"
                                  className="max-h-64 max-w-full object-cover rounded-xl"
                                  loading="lazy"
                                />
                                <span className="absolute inset-0 bg-slate-900/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                  <ZoomIn className="w-6 h-6 text-white drop-shadow" />
                                </span>
                              </button>
                            )}

                            {msg.content && (
                              <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                                {msg.content}
                              </p>
                            )}

                            <div
                              className={`flex items-center justify-end gap-1 text-[10px] ${
                                isMine ? 'text-emerald-100' : 'text-slate-400'
                              }`}
                            >
                              <span>{formatMessageTime(msg.createdAt)}</span>
                              {isMine &&
                                (msg.isRead ? (
                                  <CheckCheck className="w-3.5 h-3.5" aria-label="Đã xem" />
                                ) : (
                                  <Check className="w-3 h-3" aria-label="Đã gửi" />
                                ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  <div ref={messagesEndRef} />
                </div>

                {/* Composer */}
                <form
                  onSubmit={handleSendMessage}
                  className="p-3 border-t border-slate-200 bg-white shrink-0 space-y-2"
                >
                  {sendError && (
                    <div className="px-3 py-1.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{sendError}</span>
                    </div>
                  )}

                  {imagePreview && (
                    <div className="relative inline-block">
                      <img
                        src={imagePreview}
                        alt="Xem trước ảnh gửi"
                        className="h-20 w-20 object-cover rounded-xl border border-slate-200 shadow-xs"
                      />
                      <button
                        type="button"
                        onClick={clearPendingImage}
                        className="absolute -top-2 -right-2 w-6 h-6 bg-slate-900 hover:bg-red-600 text-white rounded-full flex items-center justify-center shadow transition-colors"
                        aria-label="Xóa ảnh đính kèm"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="flex items-end gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePickImage}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={compressing || sending}
                      onClick={() => fileInputRef.current?.click()}
                      className="p-2.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-xl border border-slate-200 transition-colors shrink-0 disabled:opacity-50"
                      title="Đính kèm ảnh thực tế (tối đa 5MB)"
                    >
                      {compressing ? (
                        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                      ) : (
                        <ImagePlus className="w-5 h-5" />
                      )}
                    </button>

                    <textarea
                      rows={1}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Nhập tin nhắn... (Enter để gửi, Shift+Enter xuống dòng)"
                      className="flex-1 max-h-28 px-3.5 py-2.5 bg-slate-100 border border-transparent rounded-xl text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none resize-none transition-all"
                    />

                    <button
                      type="submit"
                      disabled={sending || compressing || (!draft.trim() && !imageFile)}
                      className="p-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl shadow-xs transition-colors shrink-0"
                      aria-label="Gửi tin nhắn"
                    >
                      {sending ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <Send className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>
      </div>

      {/* Lightbox Overlay */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/90 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 p-2.5 bg-white/10 hover:bg-white/20 text-white rounded-full transition-colors"
            aria-label="Đóng ảnh phóng to"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={lightboxUrl}
            alt="Ảnh phóng to"
            className="max-h-[90vh] max-w-[92vw] object-contain rounded-2xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
