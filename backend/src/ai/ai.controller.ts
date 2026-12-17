import { Controller, Post, Body, UploadedFile, UseInterceptors, UseGuards, BadRequestException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AiService } from './ai.service.js';
import { AiRateLimitGuard } from './ai-rate-limit.guard.js';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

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
    @Body() body?: { title?: string; condition?: string; notes?: string },
  ): Promise<any> {
    return await this.aiService.analyzeProduct(file, body);
  }
}
