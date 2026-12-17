import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Review } from './review.entity.js';
import { Product } from '../products/product.entity.js';
import { User } from '../users/user.entity.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface SellerRatingSummary {
  avgRating: number;
  totalReviews: number;
}

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review)
    private readonly reviewRepository: Repository<Review>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  private assertUuid(value: string, label: string): void {
    if (!value || !UUID_REGEX.test(value)) {
      throw new BadRequestException(`${label} không hợp lệ`);
    }
  }

  private formatReview(review: Review) {
    return {
      id: review.id,
      productId: review.productId,
      reviewerId: review.reviewerId,
      revieweeId: review.revieweeId,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt,
      productTitle: review.product?.title ?? null,
      product: review.product
        ? {
            id: review.product.id,
            title: review.product.title,
          }
        : null,
      reviewer: review.reviewer
        ? {
            id: review.reviewer.id,
            fullName: review.reviewer.fullName,
            avatar: review.reviewer.avatarUrl ?? null,
            isVerified: review.reviewer.isVerified === true,
          }
        : null,
    };
  }

  async getRatingSummary(userId?: string | null): Promise<SellerRatingSummary> {
    if (!userId || !UUID_REGEX.test(userId)) {
      return { avgRating: 0, totalReviews: 0 };
    }
    const raw = await this.reviewRepository
      .createQueryBuilder('review')
      .select('AVG(review.rating)', 'avg')
      .addSelect('COUNT(review.id)', 'total')
      .where('review.revieweeId = :userId', { userId })
      .getRawOne<{ avg: string | null; total: string | null }>();

    const totalReviews = Number(raw?.total || 0);
    const avgRating = totalReviews > 0 ? Number(Number(raw?.avg || 0).toFixed(1)) : 0;

    return { avgRating, totalReviews };
  }

  async createReview(
    reviewerId: string,
    dto: { productId: string; rating: number; comment?: string },
  ) {
    this.assertUuid(dto?.productId, 'Mã sản phẩm');

    const ratingNum = Number(dto?.rating);
    if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      throw new BadRequestException('Điểm đánh giá phải là số nguyên từ 1 đến 5 sao');
    }

    const product = await this.productRepository.findOne({
      where: { id: dto.productId },
    });
    if (!product) {
      throw new NotFoundException('Không tìm thấy sản phẩm');
    }

    if (product.status !== 'Đã bán') {
      throw new BadRequestException('Chỉ có thể đánh giá sau khi giao dịch đã hoàn tất');
    }

    if (!product.userId) {
      throw new BadRequestException('Sản phẩm này không có thông tin người bán');
    }

    if (String(product.userId) === String(reviewerId)) {
      throw new BadRequestException('Bạn không thể tự đánh giá chính mình');
    }

    if (!product.buyerId || String(product.buyerId) !== String(reviewerId)) {
      throw new ForbiddenException('Chỉ người mua được xác nhận mới có quyền đánh giá sản phẩm này');
    }

    const existing = await this.reviewRepository.findOne({
      where: { productId: product.id },
    });
    if (existing) {
      throw new BadRequestException('Sản phẩm này đã được đánh giá rồi');
    }

    const trimmedComment =
      typeof dto.comment === 'string' && dto.comment.trim().length > 0
        ? dto.comment.trim()
        : null;

    const review = this.reviewRepository.create({
      productId: product.id,
      reviewerId,
      revieweeId: product.userId,
      rating: ratingNum,
      comment: trimmedComment,
    });

    const saved = await this.reviewRepository.save(review);

    // Đồng bộ điểm uy tín trung bình về bảng users
    const summary = await this.getRatingSummary(product.userId);
    await this.userRepository.update(
      { id: product.userId },
      { rating: summary.avgRating },
    );

    const fullReview = await this.reviewRepository.findOne({
      where: { id: saved.id },
      relations: ['reviewer', 'product'],
    });

    return this.formatReview(fullReview || saved);
  }

  async getReviewsByUser(userId: string) {
    this.assertUuid(userId, 'Mã người dùng');

    const [reviews, summary] = await Promise.all([
      this.reviewRepository.find({
        where: { revieweeId: userId },
        relations: ['reviewer', 'product'],
        order: { createdAt: 'DESC' },
      }),
      this.getRatingSummary(userId),
    ]);

    return {
      avgRating: summary.avgRating,
      totalReviews: summary.totalReviews,
      reviews: reviews.map((r) => this.formatReview(r)),
    };
  }

  async getProductReviewStatus(productId: string, userId: string) {
    this.assertUuid(productId, 'Mã sản phẩm');

    const product = await this.productRepository.findOne({
      where: { id: productId },
    });
    if (!product) {
      throw new NotFoundException('Không tìm thấy sản phẩm');
    }

    const existing = await this.reviewRepository.findOne({
      where: { productId: product.id },
      relations: ['reviewer', 'product'],
    });

    const canReview = Boolean(
      !existing &&
        product.status === 'Đã bán' &&
        product.buyerId &&
        String(product.buyerId) === String(userId) &&
        product.userId &&
        String(product.userId) !== String(userId),
    );

    return {
      canReview,
      existingReview: existing ? this.formatReview(existing) : null,
    };
  }
}
