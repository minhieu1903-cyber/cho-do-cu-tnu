import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Bot,
  X,
  Send,
  Trash2,
  Sparkles,
  Loader2,
  MapPin,
  AlertCircle,
  ChevronRight,
} from 'lucide-react';
import { API_URL } from '../config';
import type { AiChatMessageItem, AiProvider, Product, ProductStatus } from '../types';
import { getProductStatusBadgeClass } from '../constants/tnu';
import { formatVnd, getAiProviderBadge, normalizeAiProvider } from '../utils/aiPricing';

const SESSION_STORAGE_KEY = 'tnu_ai_chat_session_id';
const FALLBACK_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=300';

const QUICK_PROMPTS = [
  'Tìm đồ phòng trọ dưới 500k khu Quyết Thắng',
  'Có giáo trình hay bàn học gần ICTU không?',
  'Mẹo kiểm tra đồ điện tử cũ khi giao dịch trực tiếp',
  'Tìm xe đạp hoặc quạt cũ giá rẻ gần Tân Thịnh',
];

interface AiChatbotWidgetProps {
  user: any | null;
  onSelectProduct: (product: Product) => void;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

function getOrCreateGuestSessionId(): string {
  try {
    const existing = localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && existing.trim().length > 0) {
      return existing.trim();
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `tnu_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(SESSION_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `tnu_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function normalizeProductCard(raw: any): Product | null {
  if (!raw || typeof raw !== 'object' || !raw.id) return null;
  const images = Array.isArray(raw.images)
    ? raw.images.filter((img: any) => typeof img === 'string' && img.trim().length > 0)
    : typeof raw.image === 'string' && raw.image.trim().length > 0
      ? [raw.image.trim()]
      : [];
  const validStatuses: ProductStatus[] = ['Đang bán', 'Đã giữ chỗ', 'Đã bán'];
  const status: ProductStatus = validStatuses.includes(raw.status) ? raw.status : 'Đang bán';

  return {
    id: String(raw.id),
    title: String(raw.title || 'Sản phẩm TNU Market'),
    price: Number(raw.price) || 0,
    category: String(raw.category || 'Đồ phòng trọ'),
    condition: String(raw.condition || 'Đã qua sử dụng'),
    location: String(raw.location || ''),
    campus: String(raw.campus || ''),
    sellerName: String(raw.sellerName || 'Sinh viên TNU'),
    sellerPhone: typeof raw.sellerPhone === 'string' ? raw.sellerPhone : undefined,
    isSellerVerified: raw.isSellerVerified === true,
    description: String(raw.description || ''),
    images,
    status,
    buyerId: raw.buyerId ?? null,
    aiMetadata: raw.aiMetadata ?? null,
    createdAt: raw.createdAt || new Date().toISOString(),
    userId: raw.userId ? String(raw.userId) : undefined,
  };
}

function extractProductsList(raw: any): Product[] {
  const candidates =
    raw?.products ??
    raw?.recommendedProducts ??
    raw?.metadata?.products ??
    raw?.metadata?.recommendedProducts ??
    [];
  if (!Array.isArray(candidates)) return [];
  return candidates
    .map(normalizeProductCard)
    .filter((item): item is Product => item !== null);
}

function extractProvider(raw: any): AiProvider | undefined {
  const candidate =
    raw?.provider ??
    raw?.aiProvider ??
    raw?.metadata?.provider ??
    raw?.metadata?.aiProvider ??
    raw?.tier;
  if (candidate === undefined || candidate === null || candidate === '') {
    return undefined;
  }
  return normalizeAiProvider(candidate);
}

function normalizeHistoryMessage(raw: any, index: number): AiChatMessageItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const role = raw.role === 'user' || raw.role === 'assistant' ? raw.role : null;
  if (!role) return null;
  const content = String(raw.content ?? raw.message ?? raw.reply ?? '').trim();
  if (!content) return null;

  return {
    id: String(raw.id || `hist-${index}-${Date.now()}`),
    role,
    content,
    provider: role === 'assistant' ? extractProvider(raw) : undefined,
    products: role === 'assistant' ? extractProductsList(raw) : [],
    recommendedProductIds: Array.isArray(raw.recommendedProductIds)
      ? raw.recommendedProductIds
      : null,
    metadata: raw.metadata ?? null,
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}

export const AiChatbotWidget: React.FC<AiChatbotWidgetProps> = ({
  user,
  onSelectProduct,
  isOpen: controlledIsOpen,
  onOpenChange,
}) => {
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;
  const setIsOpen = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const resolved = typeof next === 'function' ? next(isOpen) : next;
      if (controlledIsOpen === undefined) {
        setInternalIsOpen(resolved);
      }
      onOpenChange?.(resolved);
    },
    [controlledIsOpen, isOpen, onOpenChange],
  );
  const [sessionId, setSessionId] = useState<string>(() => getOrCreateGuestSessionId());
  const [messages, setMessages] = useState<AiChatMessageItem[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [hasLoadedHistory, setHasLoadedHistory] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const prevUserIdRef = useRef<string | null>(user?.id ? String(user.id) : null);

  const buildRequestContext = useCallback(
    (includeJsonContentType = false) => {
      const token = localStorage.getItem('tnu_access_token');
      const isAuthenticated = Boolean(user?.id && token);
      const headers: Record<string, string> = {};
      if (includeJsonContentType) {
        headers['Content-Type'] = 'application/json';
      }
      if (isAuthenticated && token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const query = isAuthenticated ? '' : `?sessionId=${encodeURIComponent(sessionId)}`;
      return { headers, query, isAuthenticated };
    },
    [user?.id, sessionId],
  );

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    });
  }, []);

  const fetchHistory = useCallback(async () => {
    setIsLoadingHistory(true);
    setErrorMsg(null);
    try {
      const { headers, query } = buildRequestContext(false);
      const res = await fetch(`${API_URL}/api/ai/chat/history${query}`, { headers });

      if (res.status === 404) {
        setMessages([]);
        setHasLoadedHistory(true);
        return;
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.message || 'Không thể tải lịch sử trò chuyện AI.');
      }

      const data = await res.json();
      if (typeof data?.sessionId === 'string' && data.sessionId.trim() && !user?.id) {
        setSessionId(data.sessionId.trim());
        try {
          localStorage.setItem(SESSION_STORAGE_KEY, data.sessionId.trim());
        } catch {
          // Bỏ qua lỗi bộ nhớ trình duyệt
        }
      }

      const rawList = Array.isArray(data)
        ? data
        : Array.isArray(data?.messages)
          ? data.messages
          : Array.isArray(data?.history)
            ? data.history
            : [];

      const normalized = rawList
        .map((item: unknown, idx: number) => normalizeHistoryMessage(item, idx))
        .filter((item: AiChatMessageItem | null): item is AiChatMessageItem => item !== null);
      setMessages(normalized);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Lỗi kết nối khi tải lịch sử Chatbot AI.');
    } finally {
      setHasLoadedHistory(true);
      setIsLoadingHistory(false);
    }
  }, [buildRequestContext, user?.id]);

  // Reset & reload chat history when user logs in / logs out
  useEffect(() => {
    const currentUserId = user?.id ? String(user.id) : null;
    if (prevUserIdRef.current !== currentUserId) {
      prevUserIdRef.current = currentUserId;
      setMessages([]);
      setErrorMsg(null);
      setHasLoadedHistory(false);
      if (!currentUserId) {
        setSessionId(getOrCreateGuestSessionId());
      }
    }
  }, [user?.id]);

  // Load history whenever chat panel is opened and history hasn't been loaded for current account/session
  useEffect(() => {
    if (isOpen && !hasLoadedHistory && !isLoadingHistory) {
      fetchHistory();
    }
  }, [isOpen, hasLoadedHistory, isLoadingHistory, fetchHistory]);

  // Focus input & scroll to bottom when opening or receiving new messages
  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [isOpen, messages.length, isSending, scrollToBottom]);

  useEffect(() => {
    if (isOpen && !isLoadingHistory) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen, isLoadingHistory]);

  const handleClearHistory = async () => {
    if (isClearing || isSending) return;
    setIsClearing(true);
    setErrorMsg(null);
    try {
      const { headers, query } = buildRequestContext(false);
      const res = await fetch(`${API_URL}/api/ai/chat/history${query}`, {
        method: 'DELETE',
        headers,
      });

      if (!res.ok && res.status !== 404) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.message || 'Không thể xóa lịch sử trò chuyện.');
      }

      setMessages([]);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Lỗi kết nối khi xóa lịch sử.');
    } finally {
      setIsClearing(false);
    }
  };

  const handleSendMessage = async (rawText?: string) => {
    const text = (rawText ?? inputValue).trim();
    if (!text || isSending) return;

    setInputValue('');
    setErrorMsg(null);

    const userMsg: AiChatMessageItem = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsSending(true);

    try {
      const { headers, isAuthenticated } = buildRequestContext(true);
      const payload: Record<string, any> = { message: text };
      if (!isAuthenticated || sessionId) {
        payload.sessionId = sessionId;
      }

      const res = await fetch(`${API_URL}/api/ai/chat`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        if (res.status === 429) {
          throw new Error(
            errData?.message ||
              'Bạn đang gửi câu hỏi AI quá nhanh (tối đa 10 lượt/phút). Vui lòng thử lại sau 1 phút.',
          );
        }
        if (res.status === 404) {
          throw new Error(
            'Không tìm thấy endpoint Chatbot AI (404). Vui lòng kiểm tra Backend đã được khởi động lại và mở route /api/ai/chat chưa.',
          );
        }
        if (res.status >= 500) {
          throw new Error(
            errData?.message ||
              `Lỗi máy chủ AI (${res.status}). Vui lòng kiểm tra cấu hình API key (Gemini/Groq) hoặc kết nối mạng trên Backend.`,
          );
        }
        throw new Error(errData?.message || `Không thể nhận phản hồi từ AI (${res.status}).`);
      }

      const data = await res.json();
      if (typeof data?.sessionId === 'string' && data.sessionId.trim() && !isAuthenticated) {
        setSessionId(data.sessionId.trim());
        try {
          localStorage.setItem(SESSION_STORAGE_KEY, data.sessionId.trim());
        } catch {
          // Bỏ qua lỗi bộ nhớ trình duyệt
        }
      }

      const replyText = String(
        data?.reply ?? data?.answer ?? data?.content ?? data?.message ?? '',
      ).trim();

      const assistantMsg: AiChatMessageItem = {
        id: String(data?.id || `assistant-${Date.now()}`),
        role: 'assistant',
        content:
          replyText || 'Xin lỗi, mình chưa thể tạo câu trả lời phù hợp lúc này. Bạn thử hỏi lại nhé!',
        provider: extractProvider(data) ?? 'gemini',
        products: extractProductsList(data),
        recommendedProductIds: Array.isArray(data?.recommendedProductIds)
          ? data.recommendedProductIds
          : null,
        metadata: data?.metadata ?? null,
        createdAt: data?.createdAt || new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      if (err instanceof TypeError && /fetch/i.test(err.message)) {
        setErrorMsg('Không thể kết nối tới máy chủ Backend. Vui lòng kiểm tra mạng hoặc đảm bảo Backend đang chạy.');
      } else {
        setErrorMsg(err?.message || 'Lỗi kết nối tới trợ lý AI. Vui lòng thử lại.');
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendMessage();
  };

  return (
    <>
      {/* Chat Window */}
      {isOpen && (
        <section
          aria-label="Chatbot AI TNU Market"
          className="fixed inset-x-3 bottom-4 h-[78dvh] max-h-[calc(100dvh-2rem)] sm:inset-auto sm:right-6 sm:bottom-[92px] sm:w-[420px] sm:h-[600px] sm:max-h-[calc(100dvh-7.5rem)] z-40 bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="bg-white border-b border-slate-200/80 text-slate-900 px-4 py-3 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/60 flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold leading-tight truncate flex items-center gap-1.5 text-slate-900">
                  <span>Trợ lý AI TNU Market</span>
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" strokeWidth={1.75} />
                </h2>
                <p className="text-[11px] text-slate-500 truncate">
                  {user?.fullName
                    ? `Xin chào, ${user.fullName}`
                    : 'Tư vấn tìm đồ cũ & mẹo mua bán an toàn'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleClearHistory}
                disabled={isClearing || isSending || messages.length === 0}
                title="Xóa lịch sử trò chuyện"
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {isClearing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                )}
                <span className="hidden sm:inline">Xóa</span>
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Đóng khung chat AI"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto scrollbar-thin px-4 py-4 space-y-3.5 bg-slate-50/70">
            {isLoadingHistory ? (
              <div className="h-full flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-6 h-6 text-emerald-600 animate-spin" />
                <span>Đang tải lịch sử trò chuyện...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full flex flex-col justify-center space-y-4 py-2">
                <div className="text-center space-y-2 px-2">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center shadow-inner">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Mình có thể giúp gì cho bạn hôm nay?
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Hỏi mình tìm đồ cũ sinh viên theo giá, trường, khu vực trọ Thái Nguyên hoặc mẹo kiểm tra đồ trước khi chốt đơn nhé!
                  </p>
                </div>

                <div className="space-y-2">
                  <span className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider px-1">
                    Gợi ý hỏi nhanh
                  </span>
                  <div className="flex flex-col gap-1.5">
                    {QUICK_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => handleSendMessage(prompt)}
                        className="text-left text-xs font-medium text-slate-700 bg-white hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 border border-slate-200 rounded-2xl px-3.5 py-2.5 transition-all shadow-2xs flex items-center justify-between gap-2 group"
                      >
                        <span className="leading-snug">{prompt}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 shrink-0 transition-transform group-hover:translate-x-0.5" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  const providerBadge =
                    !isUser && msg.provider ? getAiProviderBadge(msg.provider) : null;
                  const products = Array.isArray(msg.products) ? msg.products : [];

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-1.5`}
                    >
                      <div
                        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-2xs ${
                          isUser
                            ? 'bg-emerald-600 text-white rounded-br-md'
                            : 'bg-white text-slate-800 border border-slate-200 rounded-bl-md'
                        }`}
                      >
                        <p className="whitespace-pre-line break-words">{msg.content}</p>
                        {providerBadge && (
                          <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-end">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${providerBadge.className}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${providerBadge.dotClass}`} />
                              {providerBadge.label}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Real Recommended Product Cards */}
                      {!isUser && products.length > 0 && (
                        <div className="w-full max-w-[94%] space-y-2 mt-0.5">
                          <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider px-1">
                            Sản phẩm gợi ý ({products.length})
                          </span>
                          {products.map((item) => {
                            const thumb = item.images[0] || FALLBACK_PRODUCT_IMAGE;
                            const areaText = [item.campus, item.location]
                              .filter(Boolean)
                              .join(' • ');
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => onSelectProduct(item)}
                                className="w-full text-left bg-white hover:bg-emerald-50/60 border border-slate-200 hover:border-emerald-300 rounded-2xl p-2 flex items-center gap-2.5 transition-all shadow-2xs group"
                              >
                                <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                                  <img
                                    src={thumb}
                                    alt={item.title}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                    loading="lazy"
                                  />
                                </div>
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex items-start justify-between gap-1.5">
                                    <h4 className="text-xs font-bold text-slate-900 line-clamp-1 group-hover:text-emerald-800">
                                      {item.title}
                                    </h4>
                                    <span
                                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md border shrink-0 ${getProductStatusBadgeClass(item.status)}`}
                                    >
                                      {item.status}
                                    </span>
                                  </div>
                                  <div className="text-xs font-extrabold text-emerald-700">
                                    {formatVnd(item.price)}
                                  </div>
                                  {areaText && (
                                    <div className="text-[10px] text-slate-500 flex items-center gap-1 truncate">
                                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                                      <span className="truncate">{areaText}</span>
                                    </div>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

                {isSending && (
                  <div className="flex items-start">
                    <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-md px-3.5 py-2.5 text-xs text-slate-600 shadow-2xs flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 text-emerald-600 animate-spin shrink-0" />
                      <span>AI đang tìm kiếm và soạn câu trả lời...</span>
                    </div>
                  </div>
                )}
              </>
            )}

            {errorMsg && (
              <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-[11px] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <span className="leading-snug">{errorMsg}</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleFormSubmit}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              disabled={isSending}
              placeholder="Hỏi tìm đồ cũ, giá cả, khu vực..."
              className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-500 focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isSending || !inputValue.trim()}
              aria-label="Gửi tin nhắn"
              className="w-10 h-10 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed text-white flex items-center justify-center shadow-sm transition-colors shrink-0"
            >
              {isSending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          </form>
        </section>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? 'Đóng trợ lý AI' : 'Mở trợ lý AI TNU Market'}
        className={`fixed bottom-5 right-4 sm:bottom-6 sm:right-6 h-12 px-5 sm:h-14 sm:px-6 items-center gap-2 sm:gap-2.5 bg-gradient-to-r from-emerald-600 via-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-[15px] sm:text-[15px] font-semibold rounded-full shadow-xl shadow-emerald-600/30 ring-4 ring-emerald-500/15 hover:scale-105 active:scale-[0.98] transition-all cursor-pointer ${
          isOpen ? 'hidden sm:inline-flex z-40' : 'inline-flex z-30'
        }`}
      >
        {isOpen ? (
          <>
            <X className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" strokeWidth={2.2} />
            <span>Đóng chat AI</span>
          </>
        ) : (
          <>
            <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" strokeWidth={2} />
            <span>Trợ lý AI</span>
          </>
        )}
      </button>
    </>
  );
};
