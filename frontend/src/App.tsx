import React, { useState, useEffect, useCallback, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { CampusItem, CategoryItem, Product, FilterState, ChatConversation } from './types';
import {
  DEFAULT_META_CAMPUSES,
  DEFAULT_META_CATEGORIES,
} from './constants/tnu';
import { Navbar } from './components/Navbar';
import { Sidebar, type SidebarActiveItem } from './components/Sidebar';
import { ConfirmLogoutModal } from './components/ConfirmLogoutModal';
import { Banner } from './components/Banner';
import { Filters } from './components/Filters';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CreateProductModal } from './components/CreateProductModal';
import { AuthModal } from './components/AuthModal';
import { VerifyStudentModal } from './components/VerifyStudentModal';
import { MyListingsModal } from './components/MyListingsModal';
import { ProfileModal } from './components/ProfileModal';
import { AdminModerationModal } from './components/AdminModerationModal';
import { ChatModal } from './components/ChatModal';
import { AiChatbotWidget } from './components/AiChatbotWidget';
import { Loader2, RefreshCw, AlertCircle, ShoppingBag, Heart, MapPin } from 'lucide-react';
import { API_URL } from './config';

function sortConversations(list: ChatConversation[]): ChatConversation[] {
  return [...list].sort((a, b) => {
    const timeA = new Date(a.lastMessageAt || a.updatedAt || a.createdAt).getTime();
    const timeB = new Date(b.lastMessageAt || b.updatedAt || b.createdAt).getTime();
    return timeB - timeA;
  });
}

export function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [totalActiveMarketCount, setTotalActiveMarketCount] = useState<number>(0);
  const [categories, setCategories] = useState<CategoryItem[]>(DEFAULT_META_CATEGORIES);
  const [campuses, setCampuses] = useState<CampusItem[]>(DEFAULT_META_CAMPUSES);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [user, setUser] = useState<any | null>(null);

  const [filters, setFilters] = useState<FilterState>({
    category: '',
    campus: '',
    search: '',
    verifiedOnly: false,
    sortBy: 'newest',
    hideSold: false,
    location: '',
    area: '',
    condition: '',
    minPrice: '',
    maxPrice: '',
    status: '',
  });
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc'>('newest');

  const favoritesKey = user?.id
    ? `tnu_secondhand_favorites_${user.id}`
    : 'tnu_secondhand_favorites_guest';

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('tnu_secondhand_favorites_guest');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isViewingFavorites, setIsViewingFavorites] = useState<boolean>(false);
  const [isMyListingsOpen, setIsMyListingsOpen] = useState<boolean>(false);
  const [myListingsRefreshKey, setMyListingsRefreshKey] = useState<number>(0);
  const [hiddenListingsCount, setHiddenListingsCount] = useState<number>(0);
  const [flaggedListings, setFlaggedListings] = useState<Product[]>([]);
  const [appealResolvedListings, setAppealResolvedListings] = useState<Product[]>([]);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isAiChatOpen, setIsAiChatOpen] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState<boolean>(false);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);

  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register'>('login');
  const [isVerifyModalOpen, setIsVerifyModalOpen] = useState<boolean>(false);

  // Realtime 1-1 Chat state
  const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [loadingConversations, setLoadingConversations] = useState<boolean>(false);
  const [chatSocket, setChatSocket] = useState<Socket | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const isChatOpenRef = useRef<boolean>(false);
  const activeConversationIdRef = useRef<string | null>(null);
  const fetchProductsRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    isChatOpenRef.current = isChatOpen;
  }, [isChatOpen]);

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  const upsertConversation = useCallback((incoming: ChatConversation) => {
    setConversations((prev) => {
      const normalized =
        isChatOpenRef.current && activeConversationIdRef.current === incoming.id
          ? { ...incoming, unreadCount: 0 }
          : incoming;
      const exists = prev.some((c) => c.id === normalized.id);
      const next = exists
        ? prev.map((c) => (c.id === normalized.id ? normalized : c))
        : [normalized, ...prev];
      return sortConversations(next);
    });
  }, []);

  const markConversationReadLocal = useCallback((conversationId: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c)),
    );
  }, []);

  const fetchProfile = useCallback(async () => {
    const token = localStorage.getItem('tnu_access_token');
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/auth/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) throw new Error('Unauthorized');
      const userData = await res.json();
      setUser(userData);
    } catch {
      localStorage.removeItem('tnu_access_token');
      setUser(null);
    }
  }, []);

  // Fetch logged-in user's listings to drive notification bell & hidden count
  const fetchHiddenListingsCount = useCallback(async () => {
    const token = localStorage.getItem('tnu_access_token');
    if (!user?.id || !token || user.role === 'admin') {
      setHiddenListingsCount(0);
      setFlaggedListings([]);
      setAppealResolvedListings([]);
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/products/mine`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data: Product[] = await res.json();
      if (Array.isArray(data)) {
        setHiddenListingsCount(data.filter((item) => item.moderationStatus === 'hidden').length);
        setFlaggedListings(data.filter((item) => item.moderationStatus === 'flagged'));
        setAppealResolvedListings(
          data.filter(
            (item) => item.appealStatus === 'approved' || item.appealStatus === 'rejected',
          ),
        );
      }
    } catch {
      // Bỏ qua lỗi mạng tạm thời
    }
  }, [user?.id, user?.role]);

  const fetchConversations = useCallback(async () => {
    const token = localStorage.getItem('tnu_access_token');
    if (!token || !user?.id || user.role === 'admin') return;
    setLoadingConversations(true);
    try {
      const res = await fetch(`${API_URL}/api/chat/conversations`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data: ChatConversation[] = await res.json();
      if (Array.isArray(data)) {
        setConversations(
          sortConversations(
            data.map((c) =>
              isChatOpenRef.current && activeConversationIdRef.current === c.id
                ? { ...c, unreadCount: 0 }
                : c,
            ),
          ),
        );
      }
    } catch {
      // Bỏ qua lỗi mạng tạm thời
    } finally {
      setLoadingConversations(false);
    }
  }, [user?.id, user?.role]);

  // Connect / disconnect Socket.IO cleanly on user login / logout
  useEffect(() => {
    const token = localStorage.getItem('tnu_access_token');
    if (!user?.id || !token) {
      if (socketRef.current) {
        socketRef.current.removeAllListeners();
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setChatSocket(null);
      setConversations([]);
      setActiveConversationId(null);
      setIsChatOpen(false);
      return;
    }

    fetchConversations();

    const socket = io(API_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;
    setChatSocket(socket);

    let hasConnectedOnce = false;
    const handleConnect = () => {
      if (hasConnectedOnce) {
        fetchConversations();
      } else {
        hasConnectedOnce = true;
      }
    };

    const handleConversationUpdated = (updated: ChatConversation) => {
      if (!updated?.id) return;
      upsertConversation(updated);
    };

    const handleMessagesRead = (payload: { conversationId: string; readerId: string }) => {
      if (payload?.conversationId && String(payload.readerId) === String(user.id)) {
        markConversationReadLocal(payload.conversationId);
      }
    };

    const handleModerationUpdated = () => {
      fetchProfile();
      fetchHiddenListingsCount();
      fetchProductsRef.current();
      setMyListingsRefreshKey((k) => k + 1);
    };

    socket.on('connect', handleConnect);
    socket.on('conversation_updated', handleConversationUpdated);
    socket.on('messages_read', handleMessagesRead);
    socket.on('moderation_updated', handleModerationUpdated);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('conversation_updated', handleConversationUpdated);
      socket.off('messages_read', handleMessagesRead);
      socket.off('moderation_updated', handleModerationUpdated);
      socket.disconnect();
      if (socketRef.current === socket) {
        socketRef.current = null;
      }
      setChatSocket((prev) => (prev === socket ? null : prev));
    };
  }, [
    user?.id,
    fetchConversations,
    fetchProfile,
    fetchHiddenListingsCount,
    upsertConversation,
    markConversationReadLocal,
  ]);

  // Check auth on load if token exists
  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  // Reload favorites whenever user account changes (DB when logged in, localStorage when guest)
  useEffect(() => {
    const token = localStorage.getItem('tnu_access_token');
    if (user?.role === 'admin') {
      setFavorites([]);
      setIsViewingFavorites(false);
      return;
    }
    if (user?.id && token) {
      let cancelled = false;
      fetch(`${API_URL}/api/favorites`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
        .then((res) => {
          if (!res.ok) throw new Error('Failed to load favorites');
          return res.json();
        })
        .then((data) => {
          if (!cancelled) {
            const ids = Array.isArray(data?.productIds)
              ? data.productIds
              : Array.isArray(data)
                ? data.map((item: any) => (typeof item === 'string' ? item : item.productId || item.id))
                : [];
            setFavorites(ids);
          }
        })
        .catch(() => {
          if (!cancelled) {
            try {
              const saved = localStorage.getItem(favoritesKey);
              setFavorites(saved ? JSON.parse(saved) : []);
            } catch {
              setFavorites([]);
            }
          }
        });
      return () => {
        cancelled = true;
      };
    }

    try {
      const saved = localStorage.getItem('tnu_secondhand_favorites_guest');
      setFavorites(saved ? JSON.parse(saved) : []);
    } catch {
      setFavorites([]);
    }
  }, [user?.id, user?.role, favoritesKey]);

  // Fetch dynamic categories & campuses from DB (fallback to static TNU defaults on error)
  const fetchMeta = useCallback(async () => {
    try {
      const [catRes, campusRes] = await Promise.all([
        fetch(`${API_URL}/api/meta/categories`),
        fetch(`${API_URL}/api/meta/campuses`),
      ]);
      if (catRes.ok) {
        const catData = await catRes.json();
        if (Array.isArray(catData) && catData.length > 0) {
          setCategories(catData);
        }
      }
      if (campusRes.ok) {
        const campusData = await campusRes.json();
        if (Array.isArray(campusData) && campusData.length > 0) {
          setCampuses(campusData);
        }
      }
    } catch {
      // Giữ nguyên dữ liệu fallback mặc định
    }
  }, []);

  useEffect(() => {
    fetchMeta();
  }, [fetchMeta]);

  // Fetch products from backend
  const fetchProducts = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (filters.category) params.append('category', filters.category);
      if (filters.campus) params.append('campus', filters.campus);
      if (filters.search) params.append('search', filters.search);
      if (filters.location) params.append('location', filters.location);
      if (filters.area) params.append('area', filters.area);
      if (filters.condition) params.append('condition', filters.condition);
      if (filters.minPrice) params.append('minPrice', filters.minPrice);
      if (filters.maxPrice) params.append('maxPrice', filters.maxPrice);
      if (filters.status) params.append('status', filters.status);

      const url = `${API_URL}/api/products${params.toString() ? `?${params.toString()}` : ''}`;
      const token = localStorage.getItem('tnu_access_token');
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const response = await fetch(url, { headers });
      if (!response.ok) {
        throw new Error(`Lỗi kết nối API: ${response.statusText}`);
      }
      const data = await response.json();
      const items: Product[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.items)
          ? data.items
          : Array.isArray(data?.data)
            ? data.data
            : [];
      setProducts(items);
      if (typeof data?.totalActiveMarketCount === 'number') {
        setTotalActiveMarketCount(data.totalActiveMarketCount);
      } else if (
        typeof data?.total === 'number' &&
        !filters.category &&
        !filters.campus &&
        !filters.search &&
        !filters.location &&
        !filters.area &&
        !filters.condition &&
        !filters.minPrice &&
        !filters.maxPrice &&
        !filters.status
      ) {
        setTotalActiveMarketCount(data.total);
      }
      setSelectedProduct((prev) =>
        prev ? items.find((item: Product) => item.id === prev.id) || prev : null,
      );
    } catch (err: any) {
      setError(err.message || `Không thể kết nối đến Backend NestJS (${API_URL}). Hãy đảm bảo Backend đang chạy!`);
    } finally {
      setLoading(false);
    }
  };

  fetchProductsRef.current = fetchProducts;

  useEffect(() => {
    fetchProducts();
  }, [
    filters.category,
    filters.campus,
    filters.search,
    filters.location,
    filters.area,
    filters.condition,
    filters.minPrice,
    filters.maxPrice,
    filters.status,
    user?.id,
  ]);

  useEffect(() => {
    fetchHiddenListingsCount();
  }, [fetchHiddenListingsCount]);

  const handleResetFilters = () => {
    setFilters({
      category: '',
      campus: '',
      search: '',
      verifiedOnly: false,
      sortBy: 'newest',
      hideSold: false,
      location: '',
      area: '',
      condition: '',
      minPrice: '',
      maxPrice: '',
      status: '',
    });
    setSortBy('newest');
  };

  const handleFilterChange = (newFilters: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
    if (newFilters.sortBy) {
      setSortBy(
        newFilters.sortBy === 'price-asc'
          ? 'price_asc'
          : newFilters.sortBy === 'price-desc'
            ? 'price_desc'
            : 'newest',
      );
    }
  };

  const handleToggleFavorite = async (product: Product, e: React.MouseEvent) => {
    e.stopPropagation();
    const token = localStorage.getItem('tnu_access_token');

    if (user?.id && token) {
      const wasFavorite = favorites.includes(product.id);
      const previousFavorites = favorites;
      const optimisticNext = wasFavorite
        ? favorites.filter((id) => id !== product.id)
        : [...favorites, product.id];

      setFavorites(optimisticNext);

      try {
        const res = await fetch(`${API_URL}/api/favorites/${product.id}/toggle`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (!res.ok) {
          throw new Error('Không thể cập nhật danh sách yêu thích');
        }
        const data = await res.json().catch(() => null);
        if (data && typeof data.favorited === 'boolean') {
          setFavorites((curr) =>
            data.favorited
              ? curr.includes(product.id)
                ? curr
                : [...curr, product.id]
              : curr.filter((id) => id !== product.id),
          );
        }
      } catch (err: any) {
        setFavorites(previousFavorites);
        alert(err?.message || 'Không thể lưu yêu thích, vui lòng thử lại.');
      }
      return;
    }

    setFavorites((prev) => {
      const next = prev.includes(product.id)
        ? prev.filter((id) => id !== product.id)
        : [...prev, product.id];
      try {
        localStorage.setItem('tnu_secondhand_favorites_guest', JSON.stringify(next));
      } catch (err) {
        console.error(err);
      }
      return next;
    });
  };

  const openLoginModal = () => {
    setAuthModalTab('login');
    setIsAuthModalOpen(true);
  };

  const handleOpenChatModal = () => {
    if (!user) {
      setAuthModalTab('login');
      setIsAuthModalOpen(true);
      return;
    }
    setIsChatOpen(true);
  };

  const handleStartChat = (conversation: ChatConversation) => {
    upsertConversation(conversation);
    setActiveConversationId(conversation.id);
    setIsDetailOpen(false);
    setIsChatOpen(true);
  };

  const handleSelectProductById = useCallback(
    async (productId: string) => {
      if (!productId) return;
      const matched = products.find((item) => item.id === productId);
      if (matched) {
        setSelectedProduct(matched);
        setIsDetailOpen(true);
        return;
      }
      try {
        const token = localStorage.getItem('tnu_access_token');
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`${API_URL}/api/products/${productId}`, { headers });
        if (!res.ok) return;
        const data: Product = await res.json();
        if (data?.id) {
          setSelectedProduct(data);
          setIsDetailOpen(true);
        }
      } catch {
        // Bỏ qua lỗi mạng khi mở tin dẫn chứng
      }
    },
    [products],
  );

  const totalUnreadMessages = conversations.reduce(
    (sum, conv) => sum + (Number(conv.unreadCount) || 0),
    0,
  );

  const handleLogout = () => {
    localStorage.removeItem('tnu_access_token');
    if (socketRef.current) {
      socketRef.current.removeAllListeners();
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    setChatSocket(null);
    setIsChatOpen(false);
    setActiveConversationId(null);
    setConversations([]);
    setUser(null);
    setHiddenListingsCount(0);
    setFlaggedListings([]);
    setAppealResolvedListings([]);
    setIsMyListingsOpen(false);
    setIsAdminModalOpen(false);
    setIsProfileModalOpen(false);
    setIsVerifyModalOpen(false);
    setIsCreateModalOpen(false);
    setIsViewingFavorites(false);
    setIsLogoutConfirmOpen(false);
    setIsMobileSidebarOpen(false);
    setIsAiChatOpen(false);
  };

  const handleSelectExplore = () => {
    setIsViewingFavorites(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isStudentUser = Boolean(user && user.role !== 'admin');
  const visibleHiddenListingsCount = isStudentUser ? hiddenListingsCount : 0;
  const visibleFlaggedListings = isStudentUser ? flaggedListings : [];
  const visibleAppealResolvedListings = isStudentUser ? appealResolvedListings : [];
  const verificationRejected =
    isStudentUser && !user.isVerified && user.verificationStatus === 'rejected'
      ? { note: user.verificationNote }
      : null;
  const visibleUnreadMessagesCount = isStudentUser ? totalUnreadMessages : 0;
  const hasMobileAlertDot =
    visibleUnreadMessagesCount > 0 ||
    visibleHiddenListingsCount > 0 ||
    visibleFlaggedListings.length > 0 ||
    Boolean(verificationRejected);

  const activeSidebarItem: SidebarActiveItem = isAdminModalOpen
    ? 'admin'
    : isMyListingsOpen
      ? 'my-listings'
      : isChatOpen
        ? 'messages'
        : isAiChatOpen
          ? 'ai-chat'
          : isViewingFavorites
            ? 'favorites'
            : 'explore';

  // Client-side filtering for verifiedOnly, favorites, hideSold, status, location and sorting
  let filteredProducts = products.filter((p) => {
    if (filters.hideSold && p.status === 'Đã bán') return false;
    if (filters.status && p.status !== filters.status) return false;
    if (filters.verifiedOnly && (p as any).isSellerVerified !== true) return false;
    if (filters.location && !p.location.toLowerCase().includes(filters.location.toLowerCase())) return false;
    if (isViewingFavorites && !favorites.includes(p.id)) return false;
    return true;
  });

  filteredProducts.sort((a, b) => {
    // Push sold products to bottom
    const aSold = a.status === 'Đã bán' ? 1 : 0;
    const bSold = b.status === 'Đã bán' ? 1 : 0;
    if (aSold !== bSold) return aSold - bSold;

    if (sortBy === 'price_asc') return Number(a.price) - Number(b.price);
    if (sortBy === 'price_desc') return Number(b.price) - Number(a.price);
    // newest
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return (
    <div className="min-h-screen bg-slate-50/80 flex font-sans text-slate-900 antialiased">
      <Sidebar
        user={user}
        activeItem={activeSidebarItem}
        favoritesCount={favorites.length}
        unreadMessagesCount={visibleUnreadMessagesCount}
        hiddenListingsCount={visibleHiddenListingsCount}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onSelectExplore={handleSelectExplore}
        onOpenCreateModal={() => {
          if (!user) {
            openLoginModal();
            return;
          }
          setIsCreateModalOpen(true);
        }}
        onOpenChatModal={handleOpenChatModal}
        onSelectFavorites={() => setIsViewingFavorites(true)}
        onOpenMyListingsModal={() => setIsMyListingsOpen(true)}
        onOpenAiChat={() => setIsAiChatOpen(true)}
        onOpenAdminModal={() => setIsAdminModalOpen(true)}
        onOpenProfileModal={() => setIsProfileModalOpen(true)}
        onOpenLoginModal={openLoginModal}
        onRequestLogout={() => setIsLogoutConfirmOpen(true)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Navbar
          searchTerm={filters.search}
          onSearchChange={(val) => handleFilterChange({ search: val })}
          onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
          onSelectHome={handleSelectExplore}
          hiddenListingsCount={visibleHiddenListingsCount}
          flaggedListings={visibleFlaggedListings}
          appealResolvedListings={visibleAppealResolvedListings}
          verificationRejected={verificationRejected}
          hasMobileAlertDot={hasMobileAlertDot}
          onOpenMyListings={() => setIsMyListingsOpen(true)}
          onOpenProfile={() => setIsProfileModalOpen(true)}
          onOpenAiChat={() => setIsAiChatOpen(true)}
        />

      <main className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex-1 pb-24 lg:pt-5 lg:pb-24 lg:space-y-5">
        <Banner totalProducts={totalActiveMarketCount} />

        {filters.location && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-2xl mb-4 sm:mb-6 lg:mb-0 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm shadow-sm">
            <div className="flex items-center gap-2 font-medium min-w-0">
              <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Đang lọc theo khu vực: <strong>{filters.location}</strong> ({filteredProducts.length} sản phẩm)</span>
            </div>
            <button
              onClick={() => handleFilterChange({ location: '' })}
              className="bg-white hover:bg-emerald-100 text-emerald-800 font-bold px-3 py-1 rounded-xl text-xs border border-emerald-300 transition-colors shadow-sm flex items-center gap-1 shrink-0"
            >
              <span>Gỡ bộ lọc khu vực ×</span>
            </button>
          </div>
        )}

        {isViewingFavorites && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-2xl mb-4 sm:mb-6 lg:mb-0 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm shadow-sm">
            <div className="flex items-center gap-2 font-medium min-w-0">
              <Heart className="w-4 h-4 fill-current text-red-500 shrink-0" />
              <span>Đang xem tin đã lưu yêu thích ({filteredProducts.length} sản phẩm)</span>
            </div>
            <button
              onClick={() => setIsViewingFavorites(false)}
              className="bg-white hover:bg-emerald-100 text-emerald-800 font-bold px-3 py-1 rounded-xl text-xs border border-emerald-300 transition-colors shadow-sm shrink-0"
            >
              Xem tất cả
            </button>
          </div>
        )}

        <Filters
          filters={filters}
          onFilterChange={handleFilterChange}
          onResetFilters={handleResetFilters}
          categories={categories}
          campuses={campuses}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 bg-white border border-slate-200 rounded-2xl px-3.5 py-2.5 sm:px-5 sm:py-3 -mt-2 sm:-mt-4 mb-4 sm:mb-6 lg:mt-0 lg:mb-0 shadow-sm">
          <p className="text-xs sm:text-sm text-slate-600 font-medium">
            Hiển thị <span className="font-bold text-slate-900 tabular-nums">{filteredProducts.length}</span> sản phẩm phù hợp
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="sort-by-select" className="hidden sm:inline text-sm font-semibold text-slate-700 whitespace-nowrap">
              Sắp xếp:
            </label>
            <select
              id="sort-by-select"
              aria-label="Sắp xếp sản phẩm"
              value={sortBy}
              onChange={(e) => {
                const value = e.target.value as 'newest' | 'price_asc' | 'price_desc';
                setSortBy(value);
                setFilters((prev) => ({
                  ...prev,
                  sortBy: value === 'price_asc' ? 'price-asc' : value === 'price_desc' ? 'price-desc' : 'newest',
                }));
              }}
              className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm font-medium text-slate-700 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="newest">Mới nhất</option>
              <option value="price_asc">Giá thấp → cao</option>
              <option value="price_desc">Giá cao → thấp</option>
            </select>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="w-10 h-10 text-emerald-600 animate-spin" />
            <p className="text-slate-600 font-medium text-sm">Đang tải danh sách đồ cũ sinh viên Thái Nguyên...</p>
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center max-w-xl mx-auto my-12 space-y-3">
            <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
            <h3 className="font-bold text-lg text-red-900">Không thể tải dữ liệu từ Backend</h3>
            <p className="text-sm text-red-700">{error}</p>
            <button
              onClick={fetchProducts}
              className="bg-red-600 hover:bg-red-700 text-white font-bold px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 shadow"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Thử lại kết nối</span>
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && filteredProducts.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center max-w-lg mx-auto my-12 space-y-4 shadow-sm">
            <div className="w-16 h-16 bg-slate-100 text-slate-400 rounded-2xl mx-auto flex items-center justify-center">
              <ShoppingBag className="w-8 h-8" />
            </div>
            <h3 className="font-bold text-lg text-slate-900">Không tìm thấy sản phẩm phù hợp</h3>
            <p className="text-sm text-slate-500">
              {isViewingFavorites
                ? 'Bạn chưa lưu sản phẩm yêu thích nào hoặc không có sản phẩm nào khớp với bộ lọc hiện tại.'
                : 'Không có sản phẩm nào khớp với bộ lọc danh mục hoặc từ khóa tìm kiếm của bạn trong khu vực Đại học Thái Nguyên.'}
            </p>
            {isViewingFavorites ? (
              <button
                onClick={() => setIsViewingFavorites(false)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2.5 rounded-xl text-sm shadow"
              >
                Xem tất cả sản phẩm
              </button>
            ) : (
              <button
                onClick={handleResetFilters}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2.5 rounded-xl text-sm shadow"
              >
                Xóa bộ lọc tìm kiếm
              </button>
            )}
          </div>
        )}

        {/* Product Grid */}
        {!loading && !error && filteredProducts.length > 0 && (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                user={user}
                isFavorite={favorites.includes(product.id)}
                onToggleFavorite={handleToggleFavorite}
                onSelect={(p) => {
                  setSelectedProduct(p);
                  setIsDetailOpen(true);
                }}
              />
            ))}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-8 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 space-y-2">
          <p className="font-semibold text-slate-800 text-sm inline-flex flex-wrap items-center justify-center gap-1.5">
            <ShoppingBag className="w-4 h-4 text-emerald-600 shrink-0" strokeWidth={1.75} />
            <span>Sàn Chợ Đồ Cũ Sinh Viên Thái Nguyên (TNU Secondhand Marketplace)</span>
          </p>
          <p>Nền tảng kết nối giao lưu, thanh lý đồ dùng học tập, phòng trọ cho sinh viên các trường ICTU, TUEBA, TNUE, TNUS, TUMP, TUAF, TNUT.</p>
          <p className="text-slate-400">© 2026 TNU Secondhand. Phát triển cho Đồ án tốt nghiệp / Demo sản phẩm.</p>
        </div>
      </footer>
      </div>

      {/* Confirm Logout Modal */}
      <ConfirmLogoutModal
        isOpen={isLogoutConfirmOpen}
        onCancel={() => setIsLogoutConfirmOpen(false)}
        onConfirm={handleLogout}
      />

      {/* Product Detail Modal */}
      <ProductDetailModal
        product={selectedProduct}
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        isFavorite={selectedProduct ? favorites.includes(selectedProduct.id) : false}
        onToggleFavorite={handleToggleFavorite}
        onStartChat={handleStartChat}
        onSelectProductById={handleSelectProductById}
        onRequireLogin={openLoginModal}
        onProductUpdated={fetchProducts}
        onOpenAdmin={() => setIsAdminModalOpen(true)}
        user={user}
      />

      {/* Realtime 1-1 Chat Modal */}
      <ChatModal
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        user={user}
        socket={chatSocket}
        conversations={conversations}
        loadingConversations={loadingConversations}
        activeConversationId={activeConversationId}
        onSelectConversation={setActiveConversationId}
        onRefreshConversations={fetchConversations}
        onUpdateConversation={upsertConversation}
        onMarkConversationRead={markConversationReadLocal}
        onProductUpdated={fetchProducts}
      />

      {/* My Listings Modal */}
      <MyListingsModal
        isOpen={isMyListingsOpen}
        onClose={() => {
          setIsMyListingsOpen(false);
          fetchHiddenListingsCount();
        }}
        onProductChange={() => {
          fetchProducts();
          fetchHiddenListingsCount();
        }}
        categories={categories}
        campuses={campuses}
        refreshKey={myListingsRefreshKey}
      />

      {/* Admin Moderation Modal */}
      <AdminModerationModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        onActionSuccess={() => {
          fetchProducts();
          fetchHiddenListingsCount();
        }}
        onMetaChange={fetchMeta}
      />

      {/* Profile Modal */}
      <ProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        user={user}
        onUpdateSuccess={(updatedUser) => setUser(updatedUser)}
        onOpenVerify={() => {
          setIsProfileModalOpen(false);
          setIsVerifyModalOpen(true);
        }}
        onOpenMyListings={() => {
          setIsProfileModalOpen(false);
          setIsMyListingsOpen(true);
        }}
        onOpenAdmin={() => {
          setIsProfileModalOpen(false);
          setIsAdminModalOpen(true);
        }}
        campuses={campuses}
      />

      {/* Create Product Modal */}
      <CreateProductModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={() => {
          fetchProducts();
          fetchHiddenListingsCount();
        }}
        user={user}
        categories={categories}
        campuses={campuses}
      />

      {/* Auth Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialTab={authModalTab}
        user={user}
        campuses={campuses}
        onSuccess={(loggedInUser) => {
          setUser(loggedInUser);
        }}
      />

      {/* Verify Student Modal */}
      <VerifyStudentModal
        isOpen={isVerifyModalOpen}
        onClose={() => setIsVerifyModalOpen(false)}
        user={user}
        onSuccess={(updatedUser) => {
          setUser(updatedUser);
        }}
      />

      {/* AI Chatbot Floating Widget */}
      <AiChatbotWidget
        user={user}
        isOpen={isAiChatOpen}
        onOpenChange={setIsAiChatOpen}
        onSelectProduct={(p) => {
          const matched = products.find((item) => item.id === p.id) || p;
          setSelectedProduct(matched);
          setIsDetailOpen(true);
        }}
      />
    </div>
  );
}
export default App;
