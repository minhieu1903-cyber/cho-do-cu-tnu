import {
  Injectable,
  Inject,
  forwardRef,
  BadRequestException,
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { User } from '../users/user.entity.js';
import { StudentVerification, VerificationStatus } from './student-verification.entity.js';
import { Review } from '../reviews/review.entity.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { AiService } from '../ai/ai.service.js';
import { ChatGateway } from '../chat/chat.gateway.js';
import { maskPhone } from '../common/phone.util.js';

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(StudentVerification)
    private verificationRepository: Repository<StudentVerification>,
    @InjectRepository(Review)
    private reviewRepository: Repository<Review>,
    private jwtService: JwtService,
    private supabaseService: SupabaseService,
    private aiService: AiService,
    @Inject(forwardRef(() => ChatGateway))
    private chatGateway: ChatGateway,
  ) {}

  async onModuleInit() {
    const adminEmail = 'admin@tnu.edu.vn';
    const existingAdmin = await this.userRepository.findOne({ where: { email: adminEmail } });
    if (!existingAdmin) {
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash('Admin123@', salt);
      const adminUser = this.userRepository.create({
        email: adminEmail,
        passwordHash,
        fullName: 'Quản trị viên TNU',
        role: 'admin',
        isVerified: true,
      });
      await this.userRepository.save(adminUser);
    }
  }

  async register(
    dto: {
      email: string;
      password: string;
      fullName: string;
      phone?: string;
      university?: string;
      area?: string;
      studentId?: string;
    },
    file?: Express.Multer.File,
  ) {
    const existing = await this.userRepository.findOne({ where: { email: dto.email } });
    if (existing) {
      throw new BadRequestException('Email đã được sử dụng');
    }

    if (dto.studentId) {
      const existingStudent = await this.userRepository.findOne({ where: { studentId: dto.studentId } });
      if (existingStudent) {
        throw new BadRequestException('Mã số sinh viên này đã được xác thực cho một tài khoản khác');
      }
    }

    let studentCardPath: string | undefined = undefined;
    if (file) {
      studentCardPath = await this.supabaseService.uploadStudentCard(file);
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(dto.password, salt);

    const user = this.userRepository.create({
      email: dto.email,
      passwordHash,
      fullName: dto.fullName,
      phone: dto.phone,
      university: dto.university,
      area: dto.area,
      studentId: dto.studentId,
      studentCardPath,
      isVerified: false,
    });

    await this.userRepository.save(user);

    if (studentCardPath) {
      const verification = this.verificationRepository.create({
        userId: user.id,
        studentId: dto.studentId || null,
        university: dto.university || null,
        cardImagePath: studentCardPath,
        ocrResult: null,
        status: 'pending',
        adminNote: null,
      });
      await this.verificationRepository.save(verification);
    }

    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = this.jwtService.sign(payload);

    const { passwordHash: _, ...result } = user;
    const verificationStatus = await this.getUserVerificationStatus(user);
    return {
      accessToken,
      user: {
        ...result,
        verificationStatus,
      },
    };
  }

  async login(dto: { email: string; password: string }) {
    const user = await this.userRepository.findOne({ where: { email: dto.email } });
    if (!user) {
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
    }

    const isMatch = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
    }

    if (user.isBanned) {
      throw new ForbiddenException('Tài khoản đã bị khóa do vi phạm quy chế');
    }

    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = this.jwtService.sign(payload);

    const { passwordHash: _, ...result } = user;
    const verificationStatus = await this.getUserVerificationStatus(user);
    return {
      accessToken,
      user: {
        ...result,
        verificationStatus,
      },
    };
  }

  async validateUser(userId: string) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) return null;
    const { passwordHash, ...result } = user;
    return result;
  }

  async getProfile(userId: string) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Không tìm thấy người dùng');
    }
    const rawStats = await this.reviewRepository
      .createQueryBuilder('review')
      .select('AVG(review.rating)', 'avg')
      .addSelect('COUNT(review.id)', 'total')
      .where('review.revieweeId = :userId', { userId })
      .getRawOne<{ avg: string | null; total: string | null }>();

    const totalReviews = Number(rawStats?.total || 0);
    const avgRating = totalReviews > 0 ? Number(Number(rawStats?.avg || 0).toFixed(1)) : 0;

    const { passwordHash, ...result } = user;
    const verificationInfo = await this.getUserVerificationInfo(user);
    return {
      ...result,
      verificationStatus: verificationInfo.status,
      verificationNote: verificationInfo.note,
      sellerRating: {
        avgRating,
        totalReviews,
      },
    };
  }

  async updateProfile(
    userId: string,
    dto: {
      fullName?: string;
      phone?: string;
      university?: string;
      area?: string;
    },
    avatarFile?: Express.Multer.File,
  ) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Không tìm thấy người dùng');
    }

    if (dto.fullName !== undefined) user.fullName = dto.fullName;
    if (dto.phone !== undefined) {
      if (dto.phone && dto.phone.trim() !== '') {
        if (!/^0\d{9}$/.test(dto.phone)) {
          throw new BadRequestException('Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng số 0');
        }
      }
      user.phone = dto.phone;
    }
    if (dto.university !== undefined) user.university = dto.university;
    if (dto.area !== undefined) user.area = dto.area;

    const oldAvatarUrl = user.avatarUrl;
    if (avatarFile) {
      const avatarUrl = await this.supabaseService.uploadAvatar(userId, avatarFile);
      user.avatarUrl = avatarUrl;
    }

    await this.userRepository.save(user);

    if (avatarFile && oldAvatarUrl && oldAvatarUrl !== user.avatarUrl) {
      await this.supabaseService.deleteFilesByRefs(
        [oldAvatarUrl],
        this.supabaseService.getDefaultProductBucket(),
      );
    }

    const { passwordHash, ...result } = user;
    const verificationStatus = await this.getUserVerificationStatus(user);
    return {
      ...result,
      verificationStatus,
    };
  }

  async verifyStudent(userId: string, file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Vui lòng tải lên file ảnh thẻ sinh viên');
    }

    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Không tìm thấy người dùng');
    }

    if (user.isVerified === true) {
      throw new BadRequestException('Tài khoản của bạn đã được xác thực thẻ sinh viên rồi');
    }

    const oldPendingVerifications = await this.verificationRepository.find({
      where: { userId: user.id, status: 'pending' },
    });

    const studentCardPath = await this.supabaseService.uploadStudentCard(file);

    let aiResult: any;
    try {
      aiResult = await this.aiService.verifyStudentCard(file);
    } catch (error: any) {
      aiResult = {
        isValidStudentCard: false,
        fullName: user.fullName || '',
        studentId: user.studentId || '',
        university: user.university || '',
        reason:
          'Không thể quét AI tự động lúc này. Hồ sơ thẻ sinh viên đã được lưu ở trạng thái chờ Quản trị viên duyệt.',
        error: error?.message || 'AI verification unavailable',
      };
    }

    let verificationStatus: VerificationStatus = 'pending';

    if (aiResult.isValidStudentCard) {
      if (aiResult.studentId) {
        const existingUser = await this.userRepository.findOne({
          where: { studentId: aiResult.studentId },
        });
        if (existingUser && existingUser.id !== userId) {
          await this.supabaseService.deleteFilesByRefs(
            [studentCardPath],
            this.supabaseService.getStudentCardsBucket(),
          );
          throw new BadRequestException('Mã số sinh viên này đã được xác thực cho một tài khoản khác');
        }
      }

      user.isVerified = true;
      verificationStatus = 'approved';
      if (aiResult.studentId) user.studentId = aiResult.studentId;
      if (aiResult.university) user.university = aiResult.university;
      if (aiResult.fullName && !user.fullName) user.fullName = aiResult.fullName;
    }

    user.studentCardPath = studentCardPath;
    await this.userRepository.save(user);

    if (oldPendingVerifications.length > 0) {
      await this.verificationRepository.remove(oldPendingVerifications);
    }

    const verification = this.verificationRepository.create({
      userId: user.id,
      studentId: aiResult.studentId || user.studentId || null,
      university: aiResult.university || user.university || null,
      cardImagePath: studentCardPath,
      ocrResult: aiResult,
      status: verificationStatus,
      adminNote:
        verificationStatus === 'approved'
          ? 'Tự động xác thực qua AI OCR thẻ sinh viên'
          : null,
    });
    const savedVerification = await this.verificationRepository.save(verification);

    const oldPathsToDelete = oldPendingVerifications
      .map((v) => v.cardImagePath)
      .filter((p) => p && p !== studentCardPath);

    if (oldPathsToDelete.length > 0) {
      await this.supabaseService.deleteFilesByRefs(
        oldPathsToDelete,
        this.supabaseService.getStudentCardsBucket(),
      );
    }

    const { passwordHash, ...userResult } = user;
    return {
      verified: !!aiResult.isValidStudentCard,
      user: {
        ...userResult,
        verificationStatus: user.isVerified ? 'approved' : verificationStatus,
      },
      aiResult,
      verification: savedVerification,
    };
  }

  private async getUserVerificationInfo(
    user: User,
  ): Promise<{ status: 'approved' | 'pending' | 'rejected' | 'none'; note: string | null }> {
    const latest = await this.verificationRepository.findOne({
      where: { userId: user.id },
      order: { createdAt: 'DESC' },
      select: ['id', 'status', 'adminNote'],
    });
    if (user.isVerified) {
      return { status: 'approved', note: latest?.adminNote ?? null };
    }
    if (latest?.status) {
      return { status: latest.status, note: latest.adminNote ?? null };
    }
    return { status: user.studentCardPath ? 'pending' : 'none', note: null };
  }

  private async getUserVerificationStatus(user: User): Promise<'approved' | 'pending' | 'rejected' | 'none'> {
    const info = await this.getUserVerificationInfo(user);
    return info.status;
  }

  private sanitizeUser(user?: User | null) {
    if (!user) return null;
    const { passwordHash, ...result } = user;
    return result;
  }

  private sanitizeUserForAdmin(user?: User | null) {
    const sanitized = this.sanitizeUser(user);
    if (!sanitized) return null;
    return {
      ...sanitized,
      phone: maskPhone(sanitized.phone),
    };
  }

  async getVerificationsForAdmin(status?: string) {
    const where: any = {};
    if (status && ['pending', 'approved', 'rejected'].includes(status)) {
      where.status = status;
    }

    const verifications = await this.verificationRepository.find({
      where,
      relations: ['user'],
      order: { createdAt: 'DESC' },
    });

    return await Promise.all(
      verifications.map(async (v) => {
        const cardImageUrl = await this.supabaseService.getStudentCardSignedUrl(v.cardImagePath);
        return {
          id: v.id,
          userId: v.userId,
          studentId: v.studentId,
          university: v.university,
          cardImagePath: v.cardImagePath,
          cardImageUrl,
          signedUrl: cardImageUrl,
          ocrResult: v.ocrResult,
          status: v.status,
          adminNote: v.adminNote,
          createdAt: v.createdAt,
          updatedAt: v.updatedAt,
          user: this.sanitizeUserForAdmin(v.user),
        };
      }),
    );
  }

  async reviewVerification(
    verificationId: string,
    dto: {
      status: 'approved' | 'rejected';
      adminNote?: string;
      reason?: string;
      studentId?: string;
      university?: string;
    },
  ) {
    if (!dto?.status || !['approved', 'rejected'].includes(dto.status)) {
      throw new BadRequestException('Trạng thái duyệt không hợp lệ (chỉ chấp nhận approved hoặc rejected)');
    }

    const verification = await this.verificationRepository.findOne({
      where: { id: verificationId },
      relations: ['user'],
    });
    if (!verification) {
      throw new NotFoundException(`Không tìm thấy hồ sơ xác thực với ID: ${verificationId}`);
    }

    const user =
      verification.user ||
      (await this.userRepository.findOne({ where: { id: verification.userId } }));
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản sinh viên tương ứng');
    }

    const previousStatus = verification.status;
    const note = dto.adminNote ?? dto.reason ?? null;

    if (dto.status === 'approved') {
      const resolvedStudentId =
        (dto.studentId !== undefined ? dto.studentId : null) ||
        verification.studentId ||
        verification.ocrResult?.studentId ||
        user.studentId ||
        null;

      if (resolvedStudentId) {
        const existingUser = await this.userRepository.findOne({
          where: { studentId: resolvedStudentId },
        });
        if (existingUser && existingUser.id !== user.id) {
          throw new BadRequestException('Mã số sinh viên này đã được xác thực cho một tài khoản khác');
        }
        user.studentId = resolvedStudentId;
        verification.studentId = resolvedStudentId;
      }

      const resolvedUniversity =
        (dto.university !== undefined ? dto.university : null) ||
        verification.university ||
        verification.ocrResult?.university ||
        user.university ||
        null;

      if (resolvedUniversity) {
        user.university = resolvedUniversity;
        verification.university = resolvedUniversity;
      }

      user.isVerified = true;
      if (verification.cardImagePath) {
        user.studentCardPath = verification.cardImagePath;
      }
      await this.userRepository.save(user);

      verification.status = 'approved';
      verification.adminNote = note;
    } else {
      verification.status = 'rejected';
      verification.adminNote = note || 'Ảnh thẻ sinh viên chưa rõ hoặc thông tin không hợp lệ';

      if (previousStatus === 'approved') {
        const otherApprovedCount = await this.verificationRepository.count({
          where: { userId: user.id, status: 'approved' },
        });
        // Nếu chỉ có duy nhất bản ghi hiện tại đang approved thì tắt isVerified và giải phóng MSSV
        if (otherApprovedCount <= 1) {
          user.isVerified = false;
          user.studentId = null;
          await this.userRepository.save(user);
        }
      }
    }

    const saved = await this.verificationRepository.save(verification);

    this.chatGateway.emitModerationUpdated(user.id, {
      type: 'verification_reviewed',
      verificationId: saved.id,
      status: saved.status,
      adminNote: saved.adminNote,
    });
    const cardImageUrl = await this.supabaseService.getStudentCardSignedUrl(saved.cardImagePath);

    return {
      id: saved.id,
      userId: saved.userId,
      studentId: saved.studentId,
      university: saved.university,
      cardImagePath: saved.cardImagePath,
      cardImageUrl,
      signedUrl: cardImageUrl,
      ocrResult: saved.ocrResult,
      status: saved.status,
      adminNote: saved.adminNote,
      createdAt: saved.createdAt,
      updatedAt: saved.updatedAt,
      user: this.sanitizeUserForAdmin(user),
    };
  }

  async getUsersForAdmin() {
    const users = await this.userRepository.find({
      order: { createdAt: 'DESC' },
    });
    return users.map((user) => this.sanitizeUserForAdmin(user));
  }

  async setUserBanStatus(
    targetUserId: string | number,
    adminId: string | number,
    isBanned: boolean,
    banReason?: string,
  ) {
    const targetIdStr = String(targetUserId);
    const adminIdStr = String(adminId);

    const targetUser = await this.userRepository.findOne({
      where: { id: targetIdStr },
    });
    if (!targetUser) {
      throw new BadRequestException('Không tìm thấy người dùng');
    }

    if (targetIdStr === adminIdStr) {
      throw new BadRequestException('Không thể tự khóa tài khoản của chính mình');
    }

    if (targetUser.role === 'admin') {
      throw new BadRequestException('Không thể khóa tài khoản quản trị viên');
    }

    targetUser.isBanned = isBanned;
    targetUser.banReason = isBanned ? (banReason || 'Vi phạm quy định sàn sinh viên TNU') : null;

    await this.userRepository.save(targetUser);

    if (isBanned) {
      this.chatGateway.disconnectUser(targetIdStr);
    }

    return this.sanitizeUserForAdmin(targetUser);
  }
}
