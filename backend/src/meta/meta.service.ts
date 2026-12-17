import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from './category.entity.js';
import { Campus, CampusType } from './campus.entity.js';
import { INITIAL_CATEGORIES, INITIAL_CAMPUSES } from './meta.seed.js';
import { User } from '../users/user.entity.js';
import { Product, VALID_PRODUCT_STATUSES } from '../products/product.entity.js';
import { Report } from '../products/report.entity.js';
import { StudentVerification } from '../auth/student-verification.entity.js';

@Injectable()
export class MetaService implements OnModuleInit {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
    @InjectRepository(Campus)
    private readonly campusRepository: Repository<Campus>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(Report)
    private readonly reportRepository: Repository<Report>,
    @InjectRepository(StudentVerification)
    private readonly verificationRepository: Repository<StudentVerification>,
  ) {}

  async onModuleInit() {
    const categoryCount = await this.categoryRepository.count();
    if (categoryCount === 0) {
      const entities = INITIAL_CATEGORIES.map((item) =>
        this.categoryRepository.create(item),
      );
      await this.categoryRepository.save(entities);
    }

    const campusCount = await this.campusRepository.count();
    if (campusCount === 0) {
      const entities = INITIAL_CAMPUSES.map((item) =>
        this.campusRepository.create(item),
      );
      await this.campusRepository.save(entities);
    }
  }

  private slugify(input: string): string {
    return input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  // ==================== PUBLIC META ====================

  async getActiveCategories(): Promise<Category[]> {
    return this.categoryRepository.find({
      where: { isActive: true },
      order: { createdAt: 'ASC' },
    });
  }

  async getActiveCampuses(type?: string): Promise<Campus[]> {
    const where: any = { isActive: true };
    if (type && ['university', 'area'].includes(type)) {
      where.type = type as CampusType;
    }
    return this.campusRepository.find({
      where,
      order: { type: 'DESC', createdAt: 'ASC' },
    });
  }

  // ==================== ADMIN CATEGORIES CRUD ====================

  async getAllCategories(): Promise<Category[]> {
    return this.categoryRepository.find({
      order: { createdAt: 'ASC' },
    });
  }

  async getCategoryById(id: string): Promise<Category> {
    const category = await this.categoryRepository.findOne({ where: { id } });
    if (!category) {
      throw new NotFoundException(`Không tìm thấy danh mục với ID: ${id}`);
    }
    return category;
  }

  async createCategory(dto: {
    name: string;
    slug?: string;
    icon?: string | null;
    isActive?: boolean;
  }): Promise<Category> {
    const name = dto?.name?.trim();
    if (!name) {
      throw new BadRequestException('Tên danh mục không được để trống');
    }

    const slug = (dto.slug?.trim() || this.slugify(name)) || `category-${Date.now()}`;

    const existingByName = await this.categoryRepository.findOne({ where: { name } });
    if (existingByName) {
      throw new BadRequestException(`Danh mục "${name}" đã tồn tại`);
    }

    const existingBySlug = await this.categoryRepository.findOne({ where: { slug } });
    if (existingBySlug) {
      throw new BadRequestException(`Slug "${slug}" đã tồn tại`);
    }

    const category = this.categoryRepository.create({
      name,
      slug,
      icon: dto.icon ?? null,
      isActive: dto.isActive !== undefined ? Boolean(dto.isActive) : true,
    });
    return this.categoryRepository.save(category);
  }

  async updateCategory(
    id: string,
    dto: {
      name?: string;
      slug?: string;
      icon?: string | null;
      isActive?: boolean;
    },
  ): Promise<Category> {
    const category = await this.getCategoryById(id);
    const oldName = category.name;

    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      if (!trimmedName) {
        throw new BadRequestException('Tên danh mục không được để trống');
      }
      if (trimmedName !== category.name) {
        const dup = await this.categoryRepository.findOne({ where: { name: trimmedName } });
        if (dup && dup.id !== category.id) {
          throw new BadRequestException(`Danh mục "${trimmedName}" đã tồn tại`);
        }
        category.name = trimmedName;
      }
    }

    if (dto.slug !== undefined) {
      const nextSlug = dto.slug.trim() || this.slugify(category.name);
      if (nextSlug !== category.slug) {
        const dup = await this.categoryRepository.findOne({ where: { slug: nextSlug } });
        if (dup && dup.id !== category.id) {
          throw new BadRequestException(`Slug "${nextSlug}" đã tồn tại`);
        }
        category.slug = nextSlug;
      }
    }

    if (dto.icon !== undefined) {
      category.icon = dto.icon;
    }

    if (dto.isActive !== undefined) {
      category.isActive = Boolean(dto.isActive);
    }

    if (category.name !== oldName) {
      return this.categoryRepository.manager.transaction(async (manager) => {
        const saved = await manager.save(Category, category);
        await manager.update(Product, { category: oldName }, { category: category.name });
        return saved;
      });
    }

    return this.categoryRepository.save(category);
  }

  async deleteCategory(id: string): Promise<{ message: string; id: string }> {
    const category = await this.getCategoryById(id);
    const productCount = await this.productRepository.count({
      where: { category: category.name },
    });
    if (productCount > 0) {
      throw new ConflictException('Đang có dữ liệu sử dụng, vui lòng chọn Ẩn thay vì Xóa');
    }
    await this.categoryRepository.remove(category);
    return { message: 'Xóa danh mục thành công', id };
  }

  // ==================== ADMIN CAMPUSES CRUD ====================

  async getAllCampuses(type?: string): Promise<Campus[]> {
    const where: any = {};
    if (type && ['university', 'area'].includes(type)) {
      where.type = type as CampusType;
    }
    return this.campusRepository.find({
      where,
      order: { type: 'DESC', createdAt: 'ASC' },
    });
  }

  async getCampusById(id: string): Promise<Campus> {
    const campus = await this.campusRepository.findOne({ where: { id } });
    if (!campus) {
      throw new NotFoundException(`Không tìm thấy trường/khu vực với ID: ${id}`);
    }
    return campus;
  }

  async createCampus(dto: {
    name: string;
    type?: CampusType;
    address?: string | null;
    isActive?: boolean;
  }): Promise<Campus> {
    const name = dto?.name?.trim();
    if (!name) {
      throw new BadRequestException('Tên trường hoặc khu vực không được để trống');
    }

    const type: CampusType = dto.type || 'university';
    if (!['university', 'area'].includes(type)) {
      throw new BadRequestException('Loại địa điểm chỉ chấp nhận "university" hoặc "area"');
    }

    const existing = await this.campusRepository.findOne({ where: { name } });
    if (existing) {
      throw new BadRequestException(`Trường/khu vực "${name}" đã tồn tại`);
    }

    const campus = this.campusRepository.create({
      name,
      type,
      address: dto.address ?? null,
      isActive: dto.isActive !== undefined ? Boolean(dto.isActive) : true,
    });
    return this.campusRepository.save(campus);
  }

  async updateCampus(
    id: string,
    dto: {
      name?: string;
      type?: CampusType;
      address?: string | null;
      isActive?: boolean;
    },
  ): Promise<Campus> {
    const campus = await this.getCampusById(id);
    const oldName = campus.name;
    const oldType = campus.type;

    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      if (!trimmedName) {
        throw new BadRequestException('Tên trường hoặc khu vực không được để trống');
      }
      if (trimmedName !== campus.name) {
        const dup = await this.campusRepository.findOne({ where: { name: trimmedName } });
        if (dup && dup.id !== campus.id) {
          throw new BadRequestException(`Trường/khu vực "${trimmedName}" đã tồn tại`);
        }
        campus.name = trimmedName;
      }
    }

    if (dto.type !== undefined) {
      if (!['university', 'area'].includes(dto.type)) {
        throw new BadRequestException('Loại địa điểm chỉ chấp nhận "university" hoặc "area"');
      }
      campus.type = dto.type;
    }

    if (dto.address !== undefined) {
      campus.address = dto.address;
    }

    if (dto.isActive !== undefined) {
      campus.isActive = Boolean(dto.isActive);
    }

    if (campus.name !== oldName) {
      return this.campusRepository.manager.transaction(async (manager) => {
        const saved = await manager.save(Campus, campus);
        await manager.update(Product, { campus: oldName }, { campus: campus.name });
        await manager.update(User, { university: oldName }, { university: campus.name });
        if (oldType === 'area' || campus.type === 'area') {
          await manager.update(Product, { location: oldName }, { location: campus.name });
          await manager.update(User, { area: oldName }, { area: campus.name });
        }
        return saved;
      });
    }

    return this.campusRepository.save(campus);
  }

  async deleteCampus(id: string): Promise<{ message: string; id: string }> {
    const campus = await this.getCampusById(id);
    const [productCount, userCount] = await Promise.all([
      this.productRepository.count({
        where:
          campus.type === 'area'
            ? [{ campus: campus.name }, { location: campus.name }]
            : { campus: campus.name },
      }),
      this.userRepository.count({
        where:
          campus.type === 'area'
            ? [{ university: campus.name }, { area: campus.name }]
            : { university: campus.name },
      }),
    ]);
    if (productCount + userCount > 0) {
      throw new ConflictException('Đang có dữ liệu sử dụng, vui lòng chọn Ẩn thay vì Xóa');
    }
    await this.campusRepository.remove(campus);
    return { message: 'Xóa trường/khu vực thành công', id };
  }

  // ==================== ADMIN STATS ====================

  private normalizeCampusCode(raw?: string | null): string {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (!trimmed) return 'Khác';

    const lower = trimmed.toLowerCase();
    const ascii = trimmed
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();

    if (lower.includes('ictu') || ascii.includes('cong nghe thong tin') || ascii.includes('cntt')) {
      return 'ICTU';
    }
    if (lower.includes('tueba') || ascii.includes('kinh te')) {
      return 'TUEBA';
    }
    if (lower.includes('tnue') || lower.includes('tuee') || ascii.includes('su pham')) {
      return 'TNUE';
    }
    if (lower.includes('tnus') || ascii.includes('khoa hoc')) {
      return 'TNUS';
    }
    if (lower.includes('tump') || ascii.includes('y duoc')) {
      return 'TUMP';
    }
    if (lower.includes('tuaf') || ascii.includes('nong lam')) {
      return 'TUAF';
    }
    if (lower.includes('tnut') || ascii.includes('ky thuat cong nghiep')) {
      return 'TNUT';
    }

    return trimmed;
  }

  private getLast7DaysVietnam(): { date: string; label: string }[] {
    const result: { date: string; label: string }[] = [];
    const nowUtc = Date.now();
    const vnOffsetMs = 7 * 60 * 60 * 1000;

    for (let i = 6; i >= 0; i--) {
      const vnDate = new Date(nowUtc + vnOffsetMs - i * 24 * 60 * 60 * 1000);
      const year = vnDate.getUTCFullYear();
      const month = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
      const day = String(vnDate.getUTCDate()).padStart(2, '0');
      result.push({
        date: `${year}-${month}-${day}`,
        label: `${day}/${month}`,
      });
    }
    return result;
  }

  async getAdminStats() {
    const sevenDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      verifiedUsers,
      bannedUsers,
      pendingVerifications,
      totalProducts,
      activeApprovedProducts,
      pendingReports,
      pendingAppeals,
      rawByStatus,
      rawByModeration,
      rawByCategory,
      rawByCampus,
      rawLast7Days,
    ] = await Promise.all([
      this.userRepository.count({ where: { role: 'student' } }),
      this.userRepository.count({ where: { role: 'student', isVerified: true } }),
      this.userRepository.count({ where: { role: 'student', isBanned: true } }),
      this.verificationRepository.count({ where: { status: 'pending' } }),
      this.productRepository.count(),
      this.productRepository
        .createQueryBuilder('product')
        .leftJoin('product.user', 'user')
        .where('product.moderationStatus = :modStatus', { modStatus: 'approved' })
        .andWhere('product.status != :soldStatus', { soldStatus: 'Đã bán' })
        .andWhere('(user.id IS NULL OR user.isBanned = false)')
        .getCount(),
      this.reportRepository.count({ where: { status: 'pending' } }),
      this.productRepository.count({ where: { appealStatus: 'pending' } }),
      this.productRepository
        .createQueryBuilder('product')
        .select('product.status', 'status')
        .addSelect('COUNT(*)', 'count')
        .where('product.moderationStatus = :modStatus', { modStatus: 'approved' })
        .groupBy('product.status')
        .getRawMany<{ status: string; count: string }>(),
      this.productRepository
        .createQueryBuilder('product')
        .select('product.moderationStatus', 'moderationStatus')
        .addSelect('COUNT(*)', 'count')
        .groupBy('product.moderationStatus')
        .getRawMany<{ moderationStatus: string; count: string }>(),
      this.productRepository
        .createQueryBuilder('product')
        .select('product.category', 'category')
        .addSelect('COUNT(*)', 'count')
        .where('product.moderationStatus = :modStatus', { modStatus: 'approved' })
        .groupBy('product.category')
        .orderBy('COUNT(*)', 'DESC')
        .getRawMany<{ category: string; count: string }>(),
      this.productRepository
        .createQueryBuilder('product')
        .select('product.campus', 'campus')
        .addSelect('COUNT(*)', 'count')
        .where('product.moderationStatus = :modStatus', { modStatus: 'approved' })
        .groupBy('product.campus')
        .orderBy('COUNT(*)', 'DESC')
        .getRawMany<{ campus: string; count: string }>(),
      this.productRepository
        .createQueryBuilder('product')
        .select(
          "TO_CHAR(product.createdAt AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD')",
          'date',
        )
        .addSelect('COUNT(*)', 'count')
        .where('product.createdAt >= :since', { since: sevenDaysAgo })
        .andWhere('product.moderationStatus = :modStatus', { modStatus: 'approved' })
        .groupBy(
          "TO_CHAR(product.createdAt AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD')",
        )
        .orderBy('date', 'ASC')
        .getRawMany<{ date: string; count: string }>(),
    ]);

    const statusCountMap = new Map<string, number>();
    for (const row of rawByStatus) {
      statusCountMap.set(row.status, Number(row.count));
    }

    const productsByStatus = VALID_PRODUCT_STATUSES.map((status) => ({
      status,
      count: statusCountMap.get(status) || 0,
    }));

    const moderationMap = new Map<string, number>();
    for (const row of rawByModeration) {
      moderationMap.set(row.moderationStatus, Number(row.count));
    }

    const productsByCategory = rawByCategory.map((row) => ({
      category: row.category || 'Khác',
      count: Number(row.count),
    }));

    const campusCountMap = new Map<string, number>();
    for (const row of rawByCampus) {
      const normalized = this.normalizeCampusCode(row.campus);
      campusCountMap.set(normalized, (campusCountMap.get(normalized) || 0) + Number(row.count));
    }

    const productsByCampus = Array.from(campusCountMap.entries())
      .map(([campus, count]) => ({ campus, count }))
      .sort((a, b) => b.count - a.count);

    const dailyMap = new Map<string, number>();
    for (const row of rawLast7Days) {
      dailyMap.set(row.date, Number(row.count));
    }

    const newProductsLast7Days = this.getLast7DaysVietnam().map((day) => ({
      date: day.date,
      label: day.label,
      count: dailyMap.get(day.date) || 0,
    }));

    return {
      summary: {
        totalUsers,
        verifiedUsers,
        unverifiedUsers: Math.max(0, totalUsers - verifiedUsers),
        bannedUsers,
        pendingVerifications,
        totalProducts,
        activeApprovedProducts,
        pendingReports,
        pendingAppeals,
      },
      productsByStatus,
      productsByModeration: {
        approved: moderationMap.get('approved') || 0,
        flagged: moderationMap.get('flagged') || 0,
        hidden: moderationMap.get('hidden') || 0,
      },
      productsByCategory,
      productsByCampus,
      newProductsLast7Days,
    };
  }
}
