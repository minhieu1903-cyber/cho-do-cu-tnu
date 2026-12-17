import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ChatService } from './chat.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

@Controller('chat')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('conversations')
  async createConversation(@Req() req: any, @Body() body: { productId: string }) {
    return this.chatService.createOrGetConversation(req.user.id, body?.productId);
  }

  @Get('conversations')
  async getConversations(@Req() req: any) {
    return this.chatService.getConversations(req.user.id);
  }

  @Get('conversations/:id/messages')
  async getMessages(@Param('id') id: string, @Req() req: any) {
    return this.chatService.getMessages(id, req.user.id);
  }

  @Post('conversations/:id/messages')
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (req, file, cb) => {
        if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.mimetype)) {
          return cb(
            new BadRequestException(
              'Chỉ chấp nhận định dạng ảnh image/jpeg, image/png, image/webp, image/gif',
            ),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  async sendMessage(
    @Param('id') id: string,
    @Req() req: any,
    @Body() body: { content?: string },
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.chatService.sendMessage(id, req.user.id, body?.content, file);
  }
}
