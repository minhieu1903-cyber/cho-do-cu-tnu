import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Favorite } from './favorite.entity.js';
import { Product } from '../products/product.entity.js';
import { User } from '../users/user.entity.js';
import { resolveVisibleSellerPhone } from '../common/phone.util.js';

@Injectable()
export class FavoritesService {
  constructor(
    @InjectRepository(Favorite)
    private readonly favoriteRepository: Repository<Favorite>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async getMyFavorites(userId: string, viewer?: any) {
    const favorites = await this.favoriteRepository.find({
      where: { userId },
      relations: ['product'],
      order: { createdAt: 'DESC' },
    });

    const approvedFavorites = favorites.filter(
      (fav) => Boolean(fav.product) && fav.product.moderationStatus === 'approved',
    );

    const sellerIds = Array.from(
      new Set(
        approvedFavorites
          .map((fav) => fav.product?.userId)
          .filter((id): id is string => Boolean(id)),
      ),
    );

    let verifiedMap = new Map<string, boolean>();
    let bannedSet = new Set<string>();
    if (sellerIds.length > 0) {
      const sellers = await this.userRepository.find({
        where: { id: In(sellerIds) },
        select: ['id', 'isVerified', 'isBanned'],
      });
      verifiedMap = new Map(sellers.map((s) => [s.id, s.isVerified === true]));
      bannedSet = new Set(sellers.filter((s) => s.isBanned === true).map((s) => s.id));
    }

    const validFavorites = approvedFavorites.filter(
      (fav) => !fav.product.userId || !bannedSet.has(fav.product.userId),
    );

    const products = validFavorites.map((fav) => ({
      ...fav.product,
      sellerPhone: resolveVisibleSellerPhone(fav.product, viewer || { id: userId }),
      isSellerVerified: fav.product.userId
        ? verifiedMap.get(fav.product.userId) === true
        : false,
      favoritedAt: fav.createdAt,
    }));

    return {
      productIds: validFavorites.map((fav) => fav.productId),
      products,
      total: validFavorites.length,
    };
  }

  async toggleFavorite(userId: string, productId: string) {
    const product = await this.productRepository.findOne({
      where: { id: productId },
      select: ['id', 'userId', 'moderationStatus'],
    });
    if (!product) {
      throw new NotFoundException(`Không tìm thấy sản phẩm với ID: ${productId}`);
    }

    const existing = await this.favoriteRepository.findOne({
      where: { userId, productId },
    });

    if (existing) {
      await this.favoriteRepository.remove(existing);
      return {
        favorited: false,
        productId,
        message: 'Đã bỏ lưu tin khỏi danh sách yêu thích',
      };
    }

    if (product.userId && String(product.userId) === String(userId)) {
      throw new BadRequestException('Bạn không thể tự lưu tin đăng của chính mình');
    }

    if (product.moderationStatus !== 'approved') {
      throw new BadRequestException('Không thể lưu tin đăng chưa được duyệt hoặc đang bị ẩn');
    }

    try {
      const created = this.favoriteRepository.create({
        userId,
        productId,
      });
      await this.favoriteRepository.save(created);
    } catch (error: any) {
      // Nếu có race condition trùng unique constraint (23505), coi như đã lưu thành công
      if (error?.code !== '23505') {
        throw error;
      }
    }

    return {
      favorited: true,
      productId,
      message: 'Đã lưu tin vào danh sách yêu thích',
    };
  }
}
