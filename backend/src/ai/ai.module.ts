import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';
import { AiRateLimitGuard } from './ai-rate-limit.guard.js';
import { AiChatMessage } from './ai-chat-message.entity.js';

@Module({
  imports: [ConfigModule, TypeOrmModule.forFeature([AiChatMessage])],
  controllers: [AiController],
  providers: [AiService, AiRateLimitGuard],
  exports: [AiService, AiRateLimitGuard, TypeOrmModule],
})
export class AiModule {}
