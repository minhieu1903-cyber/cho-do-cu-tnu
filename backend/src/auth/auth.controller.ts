import { Controller, Post, Get, Patch, Body, Param, Query, UseGuards, Req, UploadedFile, UseInterceptors, BadRequestException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { AdminGuard } from './admin.guard.js';
import { AiRateLimitGuard } from '../ai/ai-rate-limit.guard.js';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  @UseInterceptors(
    FileInterceptor('studentCard', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (req, file, cb) => {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
          return cb(new BadRequestException('Chỉ chấp nhận định dạng ảnh image/jpeg, image/png, image/webp'), false);
        }
        cb(null, true);
      },
    }),
  )
  async register(
    @Body()
    body: {
      email: string;
      password: string;
      fullName: string;
      phone?: string;
      university?: string;
      area?: string;
      studentId?: string;
    },
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.authService.register(body, file);
  }

  @Post('login')
  async login(
    @Body()
    body: {
      email: string;
      password: string;
    },
  ) {
    return this.authService.login(body);
  }

  @Post('verify-student')
  @UseGuards(JwtAuthGuard, AiRateLimitGuard)
  @UseInterceptors(
    FileInterceptor('studentCard', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (req, file, cb) => {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
          return cb(new BadRequestException('Chỉ chấp nhận định dạng ảnh image/jpeg, image/png, image/webp'), false);
        }
        cb(null, true);
      },
    }),
  )
  async verifyStudent(
    @Req() req: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.authService.verifyStudent(req.user.id, file);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getMe(@Req() req: any) {
    return this.authService.getProfile(req.user.id);
  }

  @Patch('profile')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('avatar', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (req, file, cb) => {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
          return cb(new BadRequestException('Chỉ chấp nhận định dạng ảnh image/jpeg, image/png, image/webp'), false);
        }
        cb(null, true);
      },
    }),
  )
  async updateProfile(
    @Req() req: any,
    @Body()
    body: {
      fullName?: string;
      phone?: string;
      university?: string;
      area?: string;
    },
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.authService.updateProfile(req.user.id, body, file);
  }

  @Get('admin/users')
  @UseGuards(JwtAuthGuard, AdminGuard)
  async getUsersForAdmin() {
    return this.authService.getUsersForAdmin();
  }

  @Patch('admin/users/:id/ban')
  @UseGuards(JwtAuthGuard, AdminGuard)
  async setUserBanStatus(
    @Param('id') id: string,
    @Body() body: { isBanned: boolean; banReason?: string },
    @Req() req: any,
  ) {
    return this.authService.setUserBanStatus(
      isNaN(Number(id)) ? id : Number(id),
      req.user.id,
      body.isBanned,
      body.banReason,
    );
  }

  @Get('admin/verifications')
  @UseGuards(JwtAuthGuard, AdminGuard)
  async getVerificationsForAdmin(@Query('status') status?: string) {
    return this.authService.getVerificationsForAdmin(status);
  }

  @Patch('admin/verifications/:id')
  @UseGuards(JwtAuthGuard, AdminGuard)
  async reviewVerification(
    @Param('id') id: string,
    @Body()
    body: {
      status: 'approved' | 'rejected';
      adminNote?: string;
      reason?: string;
      studentId?: string;
      university?: string;
    },
  ) {
    return this.authService.reviewVerification(id, body);
  }
}
