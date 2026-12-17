import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';
import { AiRateLimitGuard } from './ai-rate-limit.guard.js';

@Module({
  imports: [ConfigModule],
  controllers: [AiController],
  providers: [AiService, AiRateLimitGuard],
  exports: [AiService, AiRateLimitGuard],
})
export class AiModule {}
