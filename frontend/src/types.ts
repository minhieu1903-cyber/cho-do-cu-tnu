export type ProductStatus = 'Đang bán' | 'Đã giữ chỗ' | 'Đã bán';

export interface SellerRatingSummary {
  avgRating: number;
  totalReviews: number;
}

export interface Product {
  id: string;
  title: string;
  price: number;
  category: string;
  condition: string;
  location: string;
  campus: string;
  sellerName: string;
  sellerPhone?: string | null;
  showPhone?: boolean;
  isSellerVerified?: boolean;
  sellerRating?: SellerRatingSummary;
  description: string;
  images: string[];
  status: ProductStatus;
  buyerId?: string | null;
  moderationStatus?: string;
  moderationReason?: string | null;
  appealStatus?: string;
  appealReason?: string | null;
  appealNote?: string | null;
  appealedAt?: string | null;
  aiMetadata?: Record<string, any> | null;
  createdAt: string;
  userId?: string;
}

export interface FilterState {
  category: string;
  campus: string;
  search: string;
  verifiedOnly: boolean;
  sortBy: 'newest' | 'price-asc' | 'price-desc';
  hideSold?: boolean;
  location?: string;
  area?: string;
  condition?: string;
  minPrice?: string;
  maxPrice?: string;
  status?: '' | ProductStatus;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  icon?: string | null;
  isActive: boolean;
  createdAt?: string;
}

export type CampusType = 'university' | 'area';

export interface CampusItem {
  id: string;
  name: string;
  type: CampusType;
  address?: string | null;
  isActive: boolean;
  createdAt?: string;
}

export type VerificationStatus = 'pending' | 'approved' | 'rejected';

export interface StudentVerificationItem {
  id: string;
  userId: string;
  studentId: string | null;
  university: string | null;
  cardImagePath: string;
  cardImageUrl: string | null;
  signedUrl: string | null;
  ocrResult: {
    isValidStudentCard?: boolean;
    fullName?: string;
    studentId?: string;
    university?: string;
    reason?: string;
    error?: string;
  } | null;
  status: VerificationStatus;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    phone?: string | null;
    university?: string;
    area?: string;
    studentId?: string;
    isVerified?: boolean;
    avatarUrl?: string | null;
    role?: string;
    isBanned?: boolean;
  } | null;
}

export interface AdminStatsResponse {
  summary: {
    totalUsers: number;
    verifiedUsers: number;
    unverifiedUsers: number;
    bannedUsers: number;
    pendingVerifications: number;
    totalProducts: number;
    pendingReports: number;
    pendingAppeals: number;
  };
  productsByStatus: { status: string; count: number }[];
  productsByModeration: {
    approved: number;
    flagged: number;
    hidden: number;
  };
  productsByCategory: { category: string; count: number }[];
  productsByCampus: { campus: string; count: number }[];
  newProductsLast7Days: { date: string; label: string; count: number }[];
}

export interface ChatUserSummary {
  id: string;
  fullName: string;
  avatar: string | null;
  isVerified: boolean;
}

export interface ChatProductSummary {
  id: string;
  title: string;
  price: number;
  images: string[];
  status: ProductStatus;
  moderationStatus?: string;
  buyerId: string | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  imageUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface ChatConversation {
  id: string;
  productId: string | null;
  buyerId: string;
  sellerId: string;
  lastMessageText: string | null;
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;
  product: ChatProductSummary | null;
  otherUser: ChatUserSummary | null;
  lastMessage: ChatMessage | null;
  unreadCount: number;
}

export interface PotentialBuyer {
  id: string;
  fullName: string;
  avatar: string | null;
  isVerified: boolean;
  university: string | null;
  conversationId: string;
  lastMessageAt: string | null;
}

export interface ReviewItem {
  id: string;
  productId: string;
  reviewerId: string;
  revieweeId: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  productTitle: string | null;
  product: { id: string; title: string } | null;
  reviewer: ChatUserSummary | null;
}

export interface UserReviewsResponse {
  avgRating: number;
  totalReviews: number;
  reviews: ReviewItem[];
}

export interface ProductReviewStatusResponse {
  canReview: boolean;
  existingReview: ReviewItem | null;
}

export type AiProvider = 'gemini' | 'groq' | 'fallback';

export interface InternalMarketSample {
  id: string;
  title: string;
  price: number;
  status: ProductStatus | string;
  condition: string;
  image: string | null;
}

export interface ExternalMarketSource {
  title: string;
  url: string;
}

export interface ExternalMarketMetadata {
  minPrice?: number;
  maxPrice?: number;
  summary: string;
  sources: ExternalMarketSource[];
}

export interface AiPricingMetadata {
  suggestedMin?: number;
  suggestedMax?: number;
  suggestedPrice?: number;
  priceRange?: { min: number; max: number };
  comparableCount?: number;
  minPrice?: number | null;
  avgPrice?: number | null;
  maxPrice?: number | null;
  internalSamples?: InternalMarketSample[];
  explanation?: string;
  reason?: string;
  referenceNewPrice?: number | null;
  depreciationNote?: string;
  externalMarket?: ExternalMarketMetadata | null;
  marketSources?: ExternalMarketSource[];
  provider?: AiProvider;
  model?: string;
}

export interface AiChatMessageItem {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  provider?: AiProvider;
  products?: Product[];
  recommendedProductIds?: string[] | null;
  metadata?: Record<string, any> | null;
  createdAt: string;
}
