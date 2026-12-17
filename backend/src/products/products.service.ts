import { Injectable, NotFoundException, ForbiddenException, BadRequestException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, Brackets } from 'typeorm';
import { Product, ProductStatus, VALID_PRODUCT_STATUSES } from './product.entity.js';
import { Report } from './report.entity.js';
import { User } from '../users/user.entity.js';
import { Conversation } from '../chat/conversation.entity.js';
import { Review } from '../reviews/review.entity.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { AiService } from '../ai/ai.service.js';
import { ChatService } from '../chat/chat.service.js';
import { ChatGateway } from '../chat/chat.gateway.js';
import { ReviewsService, SellerRatingSummary } from '../reviews/reviews.service.js';
import { INITIAL_PRODUCTS } from './products.seed.js';
import {
  maskPhone,
  parseShowPhone,
  resolveVisibleSellerPhone,
  VN_PHONE_REGEX,
} from '../common/phone.util.js';
import { CreateProductDto, UpdateProductDto } from './dto/product.dto.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const KNOWN_FILTER_AREAS = [
  'Quyết Thắng',
  'Tân Thịnh',
  'Quang Trung',
  'Z115',
  'Thịnh Đán',
  'Tích Lương',
  'Hoàng Văn Thụ',
  'Đồng Quang',
];

const CONDITION_MATCH_PATTERNS: Record<string, string[]> = {
  'Mới 99% (Likenew / Fullbox)': ['%99%', '%98%', '%likenew%', '%like new%', '%fullbox%'],
  'Mới 90 - 95% (Ít dùng)': ['%95%', '%90%', '%ít dùng%'],
  'Đã qua sử dụng (80 - 85%)': ['%85%', '%80%', '%đã qua sử dụng%'],
  'Cũ / Có trầy xước (60 - 75%)': ['%75%', '%70%', '%65%', '%60%', '%trầy xước%', '%cũ%'],
};

export type ProductWithSellerMeta = Product & {
  isSellerVerified: boolean;
  sellerRating?: SellerRatingSummary;
};

export interface ProductListResponse {
  items: ProductWithSellerMeta[];
  total: number;
  totalActiveMarketCount: number;
}

@Injectable()
export class ProductsService implements OnModuleInit {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Report)
    private readonly reportRepository: Repository<Report>,
    @InjectRepository(Conversation)
    private readonly conversationRepository: Repository<Conversation>,
    @InjectRepository(Review)
    private readonly reviewRepository: Repository<Review>,
    private readonly supabaseService: SupabaseService,
    private readonly aiService: AiService,
    private readonly chatService: ChatService,
    private readonly chatGateway: ChatGateway,
    private readonly reviewsService: ReviewsService,
  ) {}

  async onModuleInit() {
    const count = await this.productRepository.count();
    if (count === 0) {
      const productsToInsert = INITIAL_PRODUCTS.map((p) =>
        this.productRepository.create({
          ...p,
          status: p.status as 'Đang bán' | 'Đã giữ chỗ' | 'Đã bán',
          moderationStatus: 'approved',
        }),
      );
      await this.productRepository.save(productsToInsert);
    }
  }

  private applyPhonePrivacy<T extends Product>(product: T, viewer?: any): T {
    return {
      ...product,
      sellerPhone: resolveVisibleSellerPhone(product, viewer),
    };
  }

  private maskSellerPhoneForList<T extends Product>(product: T): T {
    return {
      ...product,
      sellerPhone: product.showPhone === true ? maskPhone(product.sellerPhone) : null,
    };
  }

  private async findRawById(id: string): Promise<Product> {
    const product = await this.productRepository.findOne({ where: { id } });
    if (!product) {
      throw new NotFoundException(`Không tìm thấy sản phẩm với ID: ${id}`);
    }
    return product;
  }

  private async ensureUserNotBanned(userId: string): Promise<void> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      select: ['id', 'isBanned'],
    });
    if (user?.isBanned) {
      throw new ForbiddenException('Tài khoản của bạn đã bị khóa quyền thao tác tin đăng');
    }
  }

  private async getSellerMetaMap(
    userIds: (string | null | undefined)[],
  ): Promise<Map<string, { isVerified: boolean; isBanned: boolean }>> {
    const uniqueIds = Array.from(new Set(userIds.filter((id): id is string => Boolean(id))));
    if (uniqueIds.length === 0) {
      return new Map();
    }
    const users = await this.userRepository.find({
      where: { id: In(uniqueIds) },
      select: ['id', 'isVerified', 'isBanned'],
    });
    return new Map(
      users.map((u) => [u.id, { isVerified: u.isVerified === true, isBanned: u.isBanned === true }]),
    );
  }

  async findAll(
    query?: {
      category?: string;
      search?: string;
      campus?: string;
      location?: string;
      area?: string;
      condition?: string;
      minPrice?: string | number;
      maxPrice?: string | number;
      status?: string;
    },
    user?: any,
  ): Promise<ProductListResponse> {
    const qb = this.productRepository
      .createQueryBuilder('product')
      .leftJoin('product.user', 'user')
      .where('product.moderationStatus = :modStatus', { modStatus: 'approved' })
      .andWhere('(user.id IS NULL OR user.isBanned = false)')
      .orderBy('product.createdAt', 'DESC');

    const category = query?.category?.trim();
    if (category) {
      qb.andWhere('product.category = :category', { category });
    }

    const status = query?.status?.trim();
    if (status && VALID_PRODUCT_STATUSES.includes(status as ProductStatus)) {
      qb.andWhere('product.status = :status', { status });
    }

    const location = query?.location?.trim();
    if (location) {
      qb.andWhere('product.location ILIKE :location', { location: `%${location}%` });
    }

    const area = query?.area?.trim();
    if (area) {
      if (area.toLowerCase() === 'khác') {
        qb.andWhere(
          new Brackets((sub) => {
            KNOWN_FILTER_AREAS.forEach((known, idx) => {
              const paramKey = `knownArea${idx}`;
              sub.andWhere(
                `(product.location NOT ILIKE :${paramKey} AND product.campus NOT ILIKE :${paramKey})`,
                { [paramKey]: `%${known}%` },
              );
            });
          }),
        );
      } else {
        qb.andWhere('(product.location ILIKE :area OR product.campus ILIKE :area)', {
          area: `%${area}%`,
        });
      }
    }

    const condition = query?.condition?.trim();
    if (condition) {
      const patterns = CONDITION_MATCH_PATTERNS[condition];
      if (patterns && patterns.length > 0) {
        qb.andWhere(
          new Brackets((sub) => {
            patterns.forEach((pattern, idx) => {
              const paramKey = `condPattern${idx}`;
              sub.orWhere(`product.condition ILIKE :${paramKey}`, { [paramKey]: pattern });
            });
          }),
        );
      } else {
        qb.andWhere('product.condition ILIKE :condition', { condition: `%${condition}%` });
      }
    }

    const parseNonNegativePrice = (raw?: string | number): number | null => {
      if (raw === undefined || raw === null || raw === '') return null;
      const num = Number(raw);
      return Number.isFinite(num) && num >= 0 ? num : null;
    };

    let minPrice = parseNonNegativePrice(query?.minPrice);
    let maxPrice = parseNonNegativePrice(query?.maxPrice);
    if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
      [minPrice, maxPrice] = [maxPrice, minPrice];
    }
    if (minPrice !== null) {
      qb.andWhere('product.price >= :minPrice', { minPrice });
    }
    if (maxPrice !== null) {
      qb.andWhere('product.price <= :maxPrice', { maxPrice });
    }

    const campus = query?.campus?.trim();
    if (campus) {
      let campusKeyword = campus;
      const parenMatch = campusKeyword.match(/\(([^)]+)\)/);
      const dashMatch = campusKeyword.match(/\s-\s([A-Za-z0-9]{2,10})\s*$/);
      if (parenMatch && parenMatch[1]) {
        campusKeyword = parenMatch[1].trim();
      } else if (dashMatch && dashMatch[1]) {
        campusKeyword = dashMatch[1].trim();
      }

      qb.andWhere('(product.campus ILIKE :campusFull OR product.campus ILIKE :campusKeyword)', {
        campusFull: `%${campus}%`,
        campusKeyword: `%${campusKeyword}%`,
      });
    }

    const [products, totalActiveMarketCount] = await Promise.all([
      qb.getMany(),
      this.productRepository
        .createQueryBuilder('product')
        .leftJoin('product.user', 'user')
        .where('product.moderationStatus = :modStatus', { modStatus: 'approved' })
        .andWhere('product.status != :soldStatus', { soldStatus: 'Đã bán' })
        .andWhere('(user.id IS NULL OR user.isBanned = false)')
        .getCount(),
    ]);

    const search = query?.search?.trim();
    const filteredProducts = search
      ? products.filter((p) => {
          const keyword = search.toLowerCase();
          return (
            p.title.toLowerCase().includes(keyword) ||
            p.description.toLowerCase().includes(keyword) ||
            p.location.toLowerCase().includes(keyword)
          );
        })
      : products;

    const sellerMetaMap = await this.getSellerMetaMap(filteredProducts.map((p) => p.userId));

    const items = filteredProducts
      .filter((product) => !product.userId || sellerMetaMap.get(product.userId)?.isBanned !== true)
      .map((product) => ({
        ...this.maskSellerPhoneForList(product),
        isSellerVerified: product.userId
          ? sellerMetaMap.get(product.userId)?.isVerified === true
          : false,
      }));

    return {
      items,
      total: items.length,
      totalActiveMarketCount,
    };
  }

  async findMine(userId: string): Promise<Product[]> {
    return await this.productRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }

  async findMyListings(userId: string): Promise<Product[]> {
    return await this.findMine(userId);
  }

  async findOne(id: string, user?: any): Promise<ProductWithSellerMeta> {
    const product = await this.productRepository.findOne({ where: { id } });
    if (!product) {
      throw new NotFoundException('Sản phẩm không tồn tại hoặc đã bị ẩn');
    }

    if (product.moderationStatus !== 'approved') {
      const isAdmin = user?.role === 'admin';
      const isOwner = Boolean(user?.id && product.userId && String(user.id) === String(product.userId));
      if (!isAdmin && !isOwner) {
        throw new NotFoundException('Sản phẩm không tồn tại hoặc đã bị ẩn');
      }
    }

    let isSellerVerified = false;
    let sellerRating: SellerRatingSummary = { avgRating: 0, totalReviews: 0 };
    if (product.userId) {
      const [seller, ratingSummary] = await Promise.all([
        this.userRepository.findOne({
          where: { id: product.userId },
          select: ['id', 'isVerified', 'isBanned'],
        }),
        this.reviewsService.getRatingSummary(product.userId),
      ]);
      if (seller?.isBanned === true) {
        throw new NotFoundException('Sản phẩm không tồn tại hoặc đã bị ẩn');
      }
      isSellerVerified = seller?.isVerified === true;
      sellerRating = ratingSummary;
    }

    return {
      ...this.applyPhonePrivacy(product, user),
      isSellerVerified,
      sellerRating,
    };
  }

  async getAllProductsForAdmin(adminUser?: any): Promise<ProductWithSellerMeta[]> {
    const products = await this.productRepository.find({
      order: { createdAt: 'DESC' },
    });
    const sellerMetaMap = await this.getSellerMetaMap(products.map((p) => p.userId));
    const viewer = adminUser || { role: 'admin' };
    return products.map((product) => ({
      ...this.applyPhonePrivacy(product, viewer),
      isSellerVerified: product.userId
        ? sellerMetaMap.get(product.userId)?.isVerified === true
        : false,
    }));
  }

  async getProductForAdmin(productId: string, adminUser?: any): Promise<Product> {
    const product = await this.productRepository.findOne({ where: { id: productId } });
    if (!product) {
      throw new NotFoundException(`Không tìm thấy sản phẩm với ID: ${productId}`);
    }
    return this.applyPhonePrivacy(product, adminUser || { role: 'admin' });
  }

  async getPotentialBuyers(productId: string, sellerId: string) {
    const product = await this.findRawById(productId);
    if (String(product.userId) !== String(sellerId)) {
      throw new ForbiddenException('Bạn không có quyền xem danh sách người hỏi mua sản phẩm này');
    }

    const conversations = await this.conversationRepository
      .createQueryBuilder('conversation')
      .leftJoinAndSelect('conversation.buyer', 'buyer')
      .where('conversation.productId = :productId', { productId })
      .orderBy(
        'COALESCE(conversation.lastMessageAt, conversation.updatedAt, conversation.createdAt)',
        'DESC',
      )
      .getMany();

    const seen = new Set<string>();
    const buyers: Array<{
      id: string;
      fullName: string;
      avatar: string | null;
      isVerified: boolean;
      university: string | null;
      conversationId: string;
      lastMessageAt: Date | null;
    }> = [];

    for (const conv of conversations) {
      if (!conv.buyer || seen.has(conv.buyer.id)) continue;
      seen.add(conv.buyer.id);
      buyers.push({
        id: conv.buyer.id,
        fullName: conv.buyer.fullName,
        avatar: conv.buyer.avatarUrl ?? null,
        isVerified: conv.buyer.isVerified === true,
        university: conv.buyer.university ?? null,
        conversationId: conv.id,
        lastMessageAt: conv.lastMessageAt ?? null,
      });
    }

    return buyers;
  }

  async completeTransaction(
    productId: string,
    sellerId: string,
    buyerId?: string,
  ): Promise<Product> {
    await this.ensureUserNotBanned(sellerId);
    const product = await this.findRawById(productId);
    if (String(product.userId) !== String(sellerId)) {
      throw new ForbiddenException('Bạn không có quyền chốt giao dịch sản phẩm này');
    }
    if (product.moderationStatus !== 'approved') {
      throw new BadRequestException('Không thể chốt giao dịch cho tin đăng chưa được duyệt hoặc đang bị ẩn');
    }

    let resolvedBuyerId: string | null = null;
    if (typeof buyerId === 'string' && buyerId.trim().length > 0) {
      const trimmedBuyerId = buyerId.trim();
      if (!UUID_REGEX.test(trimmedBuyerId)) {
        throw new BadRequestException('Mã người mua không hợp lệ');
      }
      if (String(trimmedBuyerId) === String(sellerId)) {
        throw new BadRequestException('Không thể chọn chính mình làm người mua');
      }
      const buyer = await this.userRepository.findOne({
        where: { id: trimmedBuyerId },
        select: ['id'],
      });
      if (!buyer) {
        throw new NotFoundException('Không tìm thấy tài khoản người mua');
      }
      resolvedBuyerId = buyer.id;
    }

    product.status = 'Đã bán';
    product.buyerId = resolvedBuyerId;
    const saved = await this.productRepository.save(product);

    await this.chatService.notifyProductConversationsUpdated(saved.id);
    return saved;
  }

  async updateStatus(
    id: string,
    status: ProductStatus,
    userId: string,
    buyerId?: string | null,
  ): Promise<Product> {
    await this.ensureUserNotBanned(userId);
    if (!VALID_PRODUCT_STATUSES.includes(status)) {
      throw new BadRequestException(
        `Trạng thái không hợp lệ. Chỉ chấp nhận: ${VALID_PRODUCT_STATUSES.join(', ')}`,
      );
    }
    const product = await this.findRawById(id);
    if (product.userId !== userId) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa sản phẩm này');
    }
    if (product.moderationStatus !== 'approved') {
      throw new BadRequestException('Không thể thay đổi trạng thái tin đăng chưa được duyệt hoặc đang bị ẩn');
    }
    if (product.status === 'Đã bán' && status !== 'Đã bán') {
      const reviewCount = await this.reviewRepository.count({
        where: { productId: product.id },
      });
      if (reviewCount > 0) {
        throw new BadRequestException('Sản phẩm đã có đánh giá hoàn tất giao dịch, không thể mở bán lại');
      }
    }
    if (buyerId && String(buyerId) === String(userId)) {
      throw new BadRequestException('Không thể chọn chính mình làm người mua');
    }
    product.status = status;
    if (buyerId !== undefined) {
      product.buyerId = buyerId || null;
    } else if (status === 'Đang bán') {
      product.buyerId = null;
    }
    const saved = await this.productRepository.save(product);
    await this.chatService.notifyProductConversationsUpdated(saved.id);
    return saved;
  }

  async updateProduct(
    id: string | number,
    userId: string | number,
    dto: UpdateProductDto,
  ): Promise<Product> {
    const strId = String(id);
    const strUserId = String(userId);

    await this.ensureUserNotBanned(strUserId);

    const product = await this.findRawById(strId);
    if (product.userId !== strUserId) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa sản phẩm này');
    }

    if (product.moderationStatus === 'hidden') {
      throw new ForbiddenException(
        'Tin đăng đang bị Quản trị viên ẩn, vui lòng sử dụng chức năng Kháng cáo thay vì chỉnh sửa',
      );
    }

    if (product.moderationStatus === 'flagged') {
      throw new ForbiddenException(
        'Tin đăng đang chờ Quản trị viên kiểm duyệt, không thể chỉnh sửa',
      );
    }

    if (dto.price !== undefined) {
      const priceNum = Number(dto.price);
      if (isNaN(priceNum) || priceNum < 1000 || priceNum > 500000000) {
        throw new BadRequestException('Giá sản phẩm phải từ 1.000đ đến 500.000.000đ');
      }
      product.price = priceNum;
    }

    const nextShowPhone =
      dto.showPhone !== undefined ? parseShowPhone(dto.showPhone, product.showPhone) : product.showPhone;
    const nextPhone =
      dto.sellerPhone !== undefined
        ? typeof dto.sellerPhone === 'string'
          ? dto.sellerPhone.trim()
          : ''
        : (product.sellerPhone?.trim() || '');

    if (nextShowPhone) {
      if (!nextPhone || !VN_PHONE_REGEX.test(nextPhone)) {
        throw new BadRequestException(
          'Số điện thoại người bán phải gồm đúng 10 chữ số và bắt đầu bằng số 0 khi bật hiển thị SĐT',
        );
      }
    }

    product.showPhone = nextShowPhone;
    if (dto.sellerPhone !== undefined) {
      product.sellerPhone = nextPhone || null;
    }

    const newTitle = dto.title !== undefined ? dto.title : product.title;
    const newDescription = dto.description !== undefined ? dto.description : product.description;
    const newCategory = dto.category !== undefined ? dto.category : product.category;
    const newPrice = dto.price !== undefined ? Number(dto.price) : product.price;

    if (
      (dto.title !== undefined && dto.title !== product.title) ||
      (dto.description !== undefined && dto.description !== product.description)
    ) {
      const moderation = await this.aiService.moderateListing(
        newTitle,
        newDescription,
        newCategory,
        newPrice,
      );
      product.moderationStatus = moderation.status;
      product.moderationReason = moderation.reason;
    }

    if (dto.title !== undefined) product.title = dto.title;
    if (dto.category !== undefined) product.category = dto.category;
    if (dto.condition !== undefined) product.condition = dto.condition;
    if (dto.campus !== undefined) product.campus = dto.campus;
    if (dto.location !== undefined) product.location = dto.location;
    if (dto.description !== undefined) product.description = dto.description;
    if (dto.aiMetadata !== undefined) {
      product.aiMetadata = this.parseAiMetadata(dto.aiMetadata);
    }

    const saved = await this.productRepository.save(product);
    if (saved.moderationStatus === 'flagged') {
      this.chatGateway.emitModerationUpdated(saved.userId, {
        type: 'product_flagged',
        productId: saved.id,
        title: saved.title,
        reason: saved.moderationReason,
      });
    }
    return saved;
  }

  private async closePendingReportsForDeletedProduct(productId: string): Promise<void> {
    const pendingReports = await this.reportRepository.find({
      where: { productId, status: 'pending' },
    });
    if (pendingReports.length === 0) return;
    for (const report of pendingReports) {
      report.status = 'resolved';
      report.details = report.details
        ? `${report.details}\n[Hệ thống] Tin đăng đã bị xóa`
        : 'Tin đăng đã bị xóa';
    }
    await this.reportRepository.save(pendingReports);
  }

  async remove(id: string, userId: string): Promise<{ message: string }> {
    const product = await this.findRawById(id);
    if (product.userId !== userId) {
      throw new ForbiddenException('Bạn không có quyền xóa sản phẩm này');
    }
    const images = Array.isArray(product.images) ? [...product.images] : [];
    await this.closePendingReportsForDeletedProduct(product.id);
    await this.productRepository.remove(product);
    await this.supabaseService.deleteFilesByRefs(
      images,
      this.supabaseService.getDefaultProductBucket(),
    );
    return { message: 'Xóa sản phẩm thành công' };
  }

  async adminRemove(id: string): Promise<{ message: string }> {
    const product = await this.findRawById(id);
    const ownerId = product.userId;
    const title = product.title;
    const images = Array.isArray(product.images) ? [...product.images] : [];
    await this.closePendingReportsForDeletedProduct(product.id);
    await this.productRepository.remove(product);
    await this.supabaseService.deleteFilesByRefs(
      images,
      this.supabaseService.getDefaultProductBucket(),
    );
    this.chatGateway.emitModerationUpdated(ownerId, {
      type: 'product_deleted',
      productId: id,
      title,
    });
    return { message: 'Xóa tin đăng thành công' };
  }

  async create(
    createProductDto: CreateProductDto,
    files?: Express.Multer.File[],
    authUser?: { id?: string; fullName?: string; isBanned?: boolean; banReason?: string | null },
  ): Promise<Product> {
    if (!authUser?.id) {
      throw new ForbiddenException('Vui lòng đăng nhập để đăng tin sản phẩm');
    }

    const user = await this.userRepository.findOne({
      where: { id: String(authUser.id) },
      select: ['id', 'fullName', 'isBanned', 'banReason'],
    });
    if (!user) {
      throw new ForbiddenException('Không tìm thấy tài khoản người dùng');
    }
    if (user.isBanned) {
      throw new ForbiddenException('Tài khoản đã bị khóa do vi phạm quy chế');
    }

    const priceNum = Number(createProductDto.price);
    if (isNaN(priceNum) || priceNum < 1000 || priceNum > 500000000) {
      throw new BadRequestException('Giá sản phẩm phải từ 1.000đ đến 500.000.000đ');
    }
    const showPhone = parseShowPhone(createProductDto.showPhone, false);
    const trimmedPhone =
      typeof createProductDto.sellerPhone === 'string' ? createProductDto.sellerPhone.trim() : '';
    if (showPhone && (!trimmedPhone || !VN_PHONE_REGEX.test(trimmedPhone))) {
      throw new BadRequestException(
        'Số điện thoại người bán phải gồm đúng 10 chữ số và bắt đầu bằng số 0 khi bật hiển thị SĐT',
      );
    }

    let images: string[] = [];
    if (createProductDto.images) {
      if (Array.isArray(createProductDto.images)) {
        images = createProductDto.images;
      } else if (typeof createProductDto.images === 'string') {
        try {
          const parsed = JSON.parse(createProductDto.images);
          if (Array.isArray(parsed)) images = parsed;
          else images = [createProductDto.images];
        } catch {
          images = [createProductDto.images];
        }
      }
    }

    if (files && files.length > 0) {
      const uploadedUrls = await Promise.all(
        files.map((file) => this.supabaseService.uploadProductImage(file)),
      );
      images = [...images, ...uploadedUrls];
    }

    images = images
      .filter((img): img is string => typeof img === 'string' && img.trim().length > 0)
      .map((img) => img.trim());

    if (images.length === 0) {
      throw new BadRequestException('Vui lòng cung cấp ít nhất 1 hình ảnh hợp lệ cho sản phẩm');
    }

    const moderation = await this.aiService.moderateListing(
      createProductDto.title,
      createProductDto.description,
      createProductDto.category,
      priceNum,
    );

    const parsedAiMetadata = this.parseAiMetadata(createProductDto.aiMetadata);

    const newProduct = this.productRepository.create({
      title: createProductDto.title,
      price: priceNum,
      category: createProductDto.category,
      condition: createProductDto.condition,
      location: createProductDto.location,
      campus: createProductDto.campus,
      description: createProductDto.description,
      sellerPhone: trimmedPhone || null,
      showPhone,
      images,
      userId: user.id,
      sellerName: user.fullName,
      status: 'Đang bán',
      appealStatus: 'none',
      buyerId: null,
      aiMetadata: parsedAiMetadata,
      moderationStatus: moderation.status,
      moderationReason: moderation.reason,
    });

    const saved = (await this.productRepository.save(newProduct)) as Product;
    if (saved.moderationStatus === 'flagged') {
      this.chatGateway.emitModerationUpdated(saved.userId, {
        type: 'product_flagged',
        productId: saved.id,
        title: saved.title,
        reason: saved.moderationReason,
      });
    }
    return saved;
  }

  private parseAiMetadata(raw: any): Record<string, any> | null {
    if (raw === undefined || raw === null || raw === '') {
      return null;
    }
    if (typeof raw === 'object') {
      return raw;
    }
    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw);
        return typeof parsed === 'object' && parsed !== null ? parsed : { raw };
      } catch {
        return { raw };
      }
    }
    return null;
  }

  async createReport(
    productId: string,
    body: { reason: string; details?: string; reporterName?: string },
    user?: any,
  ): Promise<Report> {
    const product = await this.productRepository.findOne({ where: { id: productId } });
    if (!product) {
      throw new NotFoundException(`Không tìm thấy sản phẩm với ID: ${productId}`);
    }

    const reporterId = user?.id || (typeof user === 'string' ? user : null);
    const reporterName = body.reporterName || user?.fullName || user?.email || 'Ẩn danh';

    if (reporterId && product.userId && product.userId === reporterId) {
      throw new BadRequestException('Bạn không thể tự báo cáo sản phẩm của chính mình');
    }

    if (reporterId) {
      const existingReport = await this.reportRepository.findOne({
        where: {
          productId: product.id,
          reporterId: reporterId,
        },
      });
      if (existingReport) {
        throw new BadRequestException('Bạn đã gửi báo cáo cho sản phẩm này rồi');
      }
    }

    const report = this.reportRepository.create({
      productId: product.id,
      productTitle: product.title,
      reporterId: reporterId || null,
      reporterName: reporterName,
      reason: body.reason,
      details: body.details || null,
      status: 'pending',
    });
    return await this.reportRepository.save(report);
  }

  async submitAppeal(productId: string, userId: string, reason: string): Promise<Product> {
    const product = await this.findRawById(productId);
    if (product.userId !== userId) {
      throw new ForbiddenException('Bạn không phải chủ sở hữu của sản phẩm này');
    }
    if (product.moderationStatus !== 'flagged' && product.moderationStatus !== 'hidden') {
      throw new BadRequestException('Chỉ có thể kháng cáo các tin bị gắn cờ hoặc bị ẩn');
    }
    if (product.appealStatus === 'pending') {
      throw new BadRequestException('Tin này đã có kháng cáo đang chờ xử lý');
    }
    const trimmedReason = reason?.trim() || '';
    if (trimmedReason.length < 10) {
      throw new BadRequestException('Lý do kháng cáo phải có ít nhất 10 ký tự');
    }

    const currentAppealCount =
      Number(product.aiMetadata?.appealCount || 0) || (product.appealedAt ? 1 : 0);
    if (currentAppealCount >= 2) {
      throw new BadRequestException('Bạn đã hết lượt kháng cáo cho tin đăng này (tối đa 2 lần)');
    }

    if (
      product.appealStatus === 'rejected' &&
      product.appealReason &&
      product.appealReason.trim().toLowerCase() === trimmedReason.toLowerCase()
    ) {
      throw new BadRequestException('Lý do kháng cáo không được trùng với lần đã bị từ chối trước đó');
    }

    product.appealStatus = 'pending';
    product.appealReason = trimmedReason;
    product.appealNote = null;
    product.appealedAt = new Date();
    product.aiMetadata = {
      ...(product.aiMetadata || {}),
      appealCount: currentAppealCount + 1,
    };
    return await this.productRepository.save(product);
  }

  async resolveAppeal(
    productId: string,
    action: 'approve' | 'reject',
    note?: string,
    adminUser?: any,
  ): Promise<Product> {
    const product = await this.productRepository.findOne({ where: { id: productId } });
    if (!product) {
      throw new NotFoundException(`Không tìm thấy sản phẩm với ID: ${productId}`);
    }
    if (action === 'approve') {
      product.moderationStatus = 'approved';
      product.moderationReason = null;
      product.appealStatus = 'approved';
      product.appealNote = note || 'Quản trị viên đã chấp nhận kháng cáo và khôi phục hiển thị tin.';
    } else if (action === 'reject') {
      product.appealStatus = 'rejected';
      product.appealNote = note || 'Kháng cáo không được chấp nhận do tin vi phạm quy chế.';
    }
    const saved = await this.productRepository.save(product);
    if (action === 'approve') {
      await this.chatService.notifyProductConversationsUpdated(saved.id);
    }
    this.chatGateway.emitModerationUpdated(saved.userId, {
      type: 'appeal_resolved',
      productId: saved.id,
      action,
      appealStatus: saved.appealStatus,
      moderationStatus: saved.moderationStatus,
      note: saved.appealNote,
    });
    return this.applyPhonePrivacy(saved, adminUser || { role: 'admin' });
  }

  async getModerationDashboard(adminUser?: any): Promise<any> {
    const flaggedProducts = await this.productRepository.find({
      where: { moderationStatus: 'flagged' },
      order: { createdAt: 'DESC' },
    });
    const hiddenProducts = await this.productRepository.find({
      where: { moderationStatus: 'hidden' },
      order: { createdAt: 'DESC' },
    });
    const appealedProducts = await this.productRepository.find({
      where: { appealStatus: 'pending' },
      order: { appealedAt: 'DESC' },
    });
    const reports = await this.reportRepository.find({
      order: { createdAt: 'DESC' },
    });
    const totalApproved = await this.productRepository.count({
      where: { moderationStatus: 'approved' },
    });
    const totalFlagged = await this.productRepository.count({
      where: { moderationStatus: 'flagged' },
    });
    const totalHidden = await this.productRepository.count({
      where: { moderationStatus: 'hidden' },
    });
    const pendingReports = await this.reportRepository.count({
      where: { status: 'pending' },
    });
    const pendingAppeals = await this.productRepository.count({
      where: { appealStatus: 'pending' },
    });

    const viewer = adminUser || { role: 'admin' };
    return {
      flaggedProducts: flaggedProducts.map((p) => this.applyPhonePrivacy(p, viewer)),
      hiddenProducts: hiddenProducts.map((p) => this.applyPhonePrivacy(p, viewer)),
      appealedProducts: appealedProducts.map((p) => this.applyPhonePrivacy(p, viewer)),
      reports,
      stats: {
        totalApproved,
        totalFlagged,
        totalHidden,
        pendingReports,
        pendingAppeals,
      },
    };
  }

  async moderateProduct(
    productId: string,
    status: 'approved' | 'hidden',
    reason?: string,
    adminUser?: any,
  ): Promise<Product> {
    const product = await this.productRepository.findOne({ where: { id: productId } });
    if (!product) {
      throw new NotFoundException(`Không tìm thấy sản phẩm với ID: ${productId}`);
    }
    product.moderationStatus = status;
    if (status === 'approved') {
      product.moderationReason = null;
      if (product.appealStatus === 'pending') {
        product.appealStatus = 'approved';
      }
    } else if (reason !== undefined) {
      product.moderationReason = reason;
    }
    const saved = await this.productRepository.save(product);

    if (status === 'hidden' || status === 'approved') {
      await this.chatService.notifyProductConversationsUpdated(saved.id);
    }

    this.chatGateway.emitModerationUpdated(saved.userId, {
      type: 'product_moderated',
      productId: saved.id,
      title: saved.title,
      moderationStatus: saved.moderationStatus,
      reason: saved.moderationReason,
    });

    return this.applyPhonePrivacy(saved, adminUser || { role: 'admin' });
  }

  async resolveReport(
    reportId: string,
    action: 'hide_product' | 'dismiss' | 'reopen',
  ): Promise<Report> {
    const report = await this.reportRepository.findOne({ where: { id: reportId } });
    if (!report) {
      throw new NotFoundException(`Không tìm thấy báo cáo với ID: ${reportId}`);
    }

    if (action === 'hide_product') {
      const product = await this.productRepository.findOne({ where: { id: report.productId } });
      if (product) {
        product.moderationStatus = 'hidden';
        product.moderationReason = report.reason || 'Bị ẩn do vi phạm quy định cộng đồng / báo cáo';
        await this.productRepository.save(product);
        await this.chatService.notifyProductConversationsUpdated(product.id);
        this.chatGateway.emitModerationUpdated(product.userId, {
          type: 'product_moderated',
          productId: product.id,
          title: product.title,
          moderationStatus: 'hidden',
          reason: product.moderationReason,
        });
      }
      report.status = 'resolved';
      const savedReport = await this.reportRepository.save(report);
      await this.reportRepository.update(
        { productId: report.productId, status: 'pending' },
        { status: 'resolved' },
      );
      return savedReport;
    } else if (action === 'dismiss') {
      report.status = 'dismissed';
    } else if (action === 'reopen') {
      if (report.status !== 'dismissed') {
        throw new BadRequestException('Chỉ có thể mở lại báo cáo đã bỏ qua');
      }
      report.status = 'pending';
    }

    return await this.reportRepository.save(report);
  }
}
