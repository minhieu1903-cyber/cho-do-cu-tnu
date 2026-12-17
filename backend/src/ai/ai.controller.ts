import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Query,
  Req,
  UploadedFile,
  UseInterceptors,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AiService } from './ai.service.js';
import { AiRateLimitGuard } from './ai-rate-limit.guard.js';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard.js';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('chat')
  @UseGuards(OptionalJwtAuthGuard, AiRateLimitGuard)
  async chat(
    @Req() req: any,
    @Body() body?: { message?: string; sessionId?: string },
  ): Promise<any> {
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!message) {
      throw new BadRequestException('Nội dung câu hỏi không được để trống');
    }
    if (message.length > 2000) {
      throw new BadRequestException('Câu hỏi quá dài (tối đa 2000 ký tự)');
    }
    return await this.aiService.chat({
      message,
      userId: req.user?.id ? String(req.user.id) : null,
      sessionId: typeof body?.sessionId === 'string' ? body.sessionId.trim() : undefined,
    });
  }

  @Get('chat/history')
  @UseGuards(OptionalJwtAuthGuard)
  async getChatHistory(
    @Req() req: any,
    @Query('sessionId') sessionId?: string,
  ): Promise<any> {
    return await this.aiService.getChatHistory(
      req.user?.id ? String(req.user.id) : null,
      typeof sessionId === 'string' ? sessionId.trim() : undefined,
    );
  }

  @Delete('chat/history')
  @UseGuards(OptionalJwtAuthGuard)
  async clearChatHistory(
    @Req() req: any,
    @Query('sessionId') sessionId?: string,
  ): Promise<any> {
    return await this.aiService.clearChatHistory(
      req.user?.id ? String(req.user.id) : null,
      typeof sessionId === 'string' ? sessionId.trim() : undefined,
    );
  }

  @Post('analyze-product')
  @UseGuards(AiRateLimitGuard)
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (req, file, cb) => {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
          return cb(new BadRequestException('Chỉ chấp nhận định dạng ảnh image/jpeg, image/png, image/webp'), false);
        }
        cb(null, true);
      },
    }),
  )
  async analyzeProduct(
    @UploadedFile() file?: Express.Multer.File,
    @Body() body?: { title?: string; condition?: string; notes?: string; category?: string },
  ): Promise<any> {
    return await this.aiService.analyzeProduct(file, body);
  }

  @Post('suggest-price')
  @UseGuards(AiRateLimitGuard)
  async suggestPrice(
    @Body()
    body?: {
      title?: string;
      category?: string;
      condition?: string;
      notes?: string;
      description?: string;
      originalPrice?: number;
    },
  ): Promise<any> {
    return await this.aiService.suggestPrice(body || {});
  }
}
