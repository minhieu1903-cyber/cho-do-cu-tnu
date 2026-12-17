import { Injectable, NotFoundException, ForbiddenException, BadRequestException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere, ILike, In } from 'typeorm';
import { Product, ProductStatus, VALID_PRODUCT_STATUSES } from './product.entity.js';
import { Report } from './report.entity.js';
import { User } from '../users/user.entity.js';
import { Conversation } from '../chat/conversation.entity.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { AiService } from '../ai/ai.service.js';
import { ChatService } from '../chat/chat.service.js';
import { ReviewsService, SellerRatingSummary } from '../reviews/reviews.service.js';
import { INITIAL_PRODUCTS } from './products.seed.js';
import {
  parseShowPhone,
  resolveVisibleSellerPhone,
  VN_PHONE_REGEX,
} from '../common/phone.util.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ProductWithSellerMeta = Product & {
  isSellerVerified: boolean;
  sellerRating?: SellerRatingSummary;
};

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
    private readonly supabaseService: SupabaseService,
    private readonly aiService: AiService,
    private readonly chatService: ChatService,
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

  private async getVerifiedUserMap(userIds: (string | null | undefined)[]): Promise<Map<string, boolean>> {
    const uniqueIds = Array.from(new Set(userIds.filter((id): id is string => Boolean(id))));
    if (uniqueIds.length === 0) {
      return new Map();
    }
    const users = await this.userRepository.find({
      where: { id: In(uniqueIds) },
      select: ['id', 'isVerified'],
    });
    return new Map(users.map((u) => [u.id, u.isVerified === true]));
  }

  async findAll(
    query?: {
      category?: string;
      search?: string;
      campus?: string;
      location?: string;
    },
    user?: any,
  ): Promise<ProductWithSellerMeta[]> {
    const baseWhere: FindOptionsWhere<Product> = { moderationStatus: 'approved' };

    if (query?.category) {
      baseWhere.category = query.category;
    }
    if (query?.location) {
      baseWhere.location = ILike(`%${query.location}%`);
    }

    let findConditions: FindOptionsWhere<Product> | FindOptionsWhere<Product>[] = baseWhere;

    if (query?.campus) {
      let campusKeyword = query.campus;
      const match = campusKeyword.match(/\(([^)]+)\)/);
      if (match && match[1]) {
        campusKeyword = match[1].trim();
      }

      findConditions = [
        {
          ...baseWhere,
          campus: ILike(`%${query.campus}%`),
        },
        {
          ...baseWhere,
          campus: ILike(`%${campusKeyword}%`),
        },
      ];
    }

    const products = await this.productRepository.find({
      where: findConditions,
      order: { createdAt: 'DESC' },
    });

    const filteredProducts = query?.search
      ? products.filter((p) => {
          const keyword = query.search.toLowerCase();
          return (
            p.title.toLowerCase().includes(keyword) ||
            p.description.toLowerCase().includes(keyword) ||
            p.location.toLowerCase().includes(keyword)
          );
        })
      : products;

    const verifiedMap = await this.getVerifiedUserMap(filteredProducts.map((p) => p.userId));

    return filteredProducts.map((product) => ({
      ...this.applyPhonePrivacy(product, user),
      isSellerVerified: product.userId ? verifiedMap.get(product.userId) === true : false,
    }));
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
          select: ['id', 'isVerified'],
        }),
        this.reviewsService.getRatingSummary(product.userId),
      ]);
      isSellerVerified = seller?.isVerified === true;
      sellerRating = ratingSummary;
    }

    return {
      ...this.applyPhonePrivacy(product, user),
      isSellerVerified,
      sellerRating,
    };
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
    product.status = status;
    if (buyerId !== undefined) {
      product.buyerId = buyerId || null;
    } else if (status === 'Đang bán') {
      product.buyerId = null;
    }
    return await this.productRepository.save(product);
  }

  async updateProduct(
    id: string | number,
    userId: string | number,
    dto: any,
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

    return await this.productRepository.save(product);
  }

  async remove(id: string, userId: string): Promise<{ message: string }> {
    const product = await this.findRawById(id);
    if (product.userId !== userId) {
      throw new ForbiddenException('Bạn không có quyền xóa sản phẩm này');
    }
    await this.productRepository.remove(product);
    return { message: 'Xóa sản phẩm thành công' };
  }

  async create(
    createProductDto: any,
    files?: Express.Multer.File[],
  ): Promise<Product> {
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

    if (createProductDto.isBanned) {
      throw new ForbiddenException(
        `Tài khoản của bạn đã bị khóa. Lý do: ${createProductDto.banReason || 'Vi phạm quy chế'}. Vui lòng liên hệ admin@tnu.edu.vn`,
      );
    }

    let userId = createProductDto.userId || createProductDto.sellerId;
    if (userId) {
      const user = await this.userRepository.findOne({ where: { id: userId } });
      if (user && user.isBanned) {
        throw new ForbiddenException(
          `Tài khoản của bạn đã bị khóa. Lý do: ${user.banReason || 'Vi phạm quy chế'}. Vui lòng liên hệ admin@tnu.edu.vn`,
        );
      }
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

    let sellerName = createProductDto.sellerName;

    if (!userId) {
      const users = await this.userRepository.find({
        order: { createdAt: 'ASC' },
        take: 1,
      });
      const firstUser = users[0];
      if (firstUser) {
        if (firstUser.isBanned) {
          throw new ForbiddenException(
            `Tài khoản của bạn đã bị khóa. Lý do: ${firstUser.banReason || 'Vi phạm quy chế'}. Vui lòng liên hệ admin@tnu.edu.vn`,
          );
        }
        userId = firstUser.id;
        if (!sellerName) {
          sellerName = firstUser.fullName;
        }
      }
    }

    const moderation = await this.aiService.moderateListing(
      createProductDto.title,
      createProductDto.description,
      createProductDto.category,
      Number(createProductDto.price),
    );

    const parsedAiMetadata = this.parseAiMetadata(createProductDto.aiMetadata);
    const initialStatus: ProductStatus = VALID_PRODUCT_STATUSES.includes(createProductDto.status)
      ? createProductDto.status
      : 'Đang bán';

    const newProduct = this.productRepository.create({
      ...createProductDto,
      price: Number(createProductDto.price),
      sellerPhone: trimmedPhone || null,
      showPhone,
      images,
      userId,
      sellerName: sellerName || 'Người bán',
      status: initialStatus,
      aiMetadata: parsedAiMetadata,
      moderationStatus: moderation.status,
      moderationReason: moderation.reason,
    });

    return (await this.productRepository.save(newProduct as any)) as Product;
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
          status: 'pending',
        },
      });
      if (existingReport) {
        throw new BadRequestException('Bạn đã gửi báo cáo cho sản phẩm này và đang chờ Quản trị viên xử lý');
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
    if (!reason || reason.trim().length < 10) {
      throw new BadRequestException('Lý do kháng cáo phải có ít nhất 10 ký tự');
    }
    product.appealStatus = 'pending';
    product.appealReason = reason.trim();
    product.appealedAt = new Date();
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
    if (reason !== undefined) {
      product.moderationReason = reason;
    }
    const saved = await this.productRepository.save(product);
    return this.applyPhonePrivacy(saved, adminUser || { role: 'admin' });
  }

  async resolveReport(
    reportId: string,
    action: 'hide_product' | 'dismiss',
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
      }
      report.status = 'resolved';
    } else if (action === 'dismiss') {
      report.status = 'dismissed';
    }

    return await this.reportRepository.save(report);
  }
}
