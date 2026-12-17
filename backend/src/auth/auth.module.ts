import { Module, forwardRef } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { JwtStrategy } from './jwt.strategy.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from './optional-jwt-auth.guard.js';
import { AdminGuard } from './admin.guard.js';
import { StudentOnlyGuard } from './student-only.guard.js';
import { User } from '../users/user.entity.js';
import { StudentVerification } from './student-verification.entity.js';
import { Review } from '../reviews/review.entity.js';
import { SupabaseModule } from '../supabase/supabase.module.js';
import { AiModule } from '../ai/ai.module.js';
import { ChatModule } from '../chat/chat.module.js';

@Module({
  imports: [
    ConfigModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET') || 'super-secret-jwt-key-change-in-production',
        signOptions: {
          expiresIn: '7d',
        },
      }),
    }),
    TypeOrmModule.forFeature([User, StudentVerification, Review]),
    SupabaseModule,
    AiModule,
    forwardRef(() => ChatModule),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, JwtAuthGuard, OptionalJwtAuthGuard, AdminGuard, StudentOnlyGuard],
  exports: [AuthService, JwtModule, JwtStrategy, PassportModule, JwtAuthGuard, OptionalJwtAuthGuard, AdminGuard, StudentOnlyGuard],
})
export class AuthModule {}
