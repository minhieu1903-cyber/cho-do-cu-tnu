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
  ParseUUIDPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ChatService } from './chat.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { StudentOnlyGuard } from '../auth/student-only.guard.js';
import { CreateConversationDto, SendMessageDto } from './dto/chat.dto.js';

@Controller('chat')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('conversations')
  @UseGuards(StudentOnlyGuard)
  async createConversation(@Req() req: any, @Body() body: CreateConversationDto) {
    return this.chatService.createOrGetConversation(req.user.id, body.productId);
  }

  @Get('conversations')
  async getConversations(@Req() req: any) {
    return this.chatService.getConversations(req.user.id);
  }

  @Get('conversations/:id/messages')
  async getMessages(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: any) {
    return this.chatService.getMessages(id, req.user.id);
  }

  @Post('conversations/:id/messages')
  @UseGuards(StudentOnlyGuard)
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (req, file, cb) => {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
          return cb(
            new BadRequestException(
              'Chỉ chấp nhận định dạng ảnh image/jpeg, image/png, image/webp',
            ),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  async sendMessage(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() req: any,
    @Body() body: SendMessageDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.chatService.sendMessage(id, req.user.id, body?.content, file);
  }
}
