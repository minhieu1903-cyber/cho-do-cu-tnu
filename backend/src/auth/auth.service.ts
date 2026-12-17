import { Injectable, BadRequestException, UnauthorizedException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { User } from '../users/user.entity.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { AiService } from '../ai/ai.service.js';

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    private jwtService: JwtService,
    private supabaseService: SupabaseService,
    private aiService: AiService,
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

    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = this.jwtService.sign(payload);

    const { passwordHash: _, ...result } = user;
    return {
      accessToken,
      user: result,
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

    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = this.jwtService.sign(payload);

    const { passwordHash: _, ...result } = user;
    return {
      accessToken,
      user: result,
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
    const { passwordHash, ...result } = user;
    return result;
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

    if (avatarFile) {
      const avatarUrl = await this.supabaseService.uploadAvatar(userId, avatarFile);
      user.avatarUrl = avatarUrl;
    }

    await this.userRepository.save(user);

    const { passwordHash, ...result } = user;
    return result;
  }

  async verifyStudent(userId: string, file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Vui lòng tải lên file ảnh thẻ sinh viên');
    }
    const studentCardPath = await this.supabaseService.uploadStudentCard(file);
    const aiResult = await this.aiService.verifyStudentCard(file);

    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Không tìm thấy người dùng');
    }

    user.studentCardPath = studentCardPath;
    if (aiResult.isValidStudentCard) {
      if (aiResult.studentId) {
        const existingUser = await this.userRepository.findOne({
          where: { studentId: aiResult.studentId },
        });
        if (existingUser && existingUser.id !== userId) {
          throw new BadRequestException('Mã số sinh viên này đã được xác thực cho một tài khoản khác');
        }
      }

      user.isVerified = true;
      if (aiResult.studentId) user.studentId = aiResult.studentId;
      if (aiResult.university) user.university = aiResult.university;
      if (aiResult.fullName && !user.fullName) user.fullName = aiResult.fullName;
    }
    await this.userRepository.save(user);

    const { passwordHash, ...userResult } = user;
    return {
      verified: !!aiResult.isValidStudentCard,
      user: userResult,
      aiResult,
    };
  }

  async getUsersForAdmin() {
    const users = await this.userRepository.find({
      order: { createdAt: 'DESC' },
    });
    return users.map((user) => {
      const { passwordHash, ...result } = user;
      return result;
    });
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

    const { passwordHash, ...result } = targetUser;
    return result;
  }
}
