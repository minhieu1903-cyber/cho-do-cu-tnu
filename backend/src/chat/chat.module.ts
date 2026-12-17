import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { Conversation } from './conversation.entity.js';
import { Message } from './message.entity.js';
import { Product } from '../products/product.entity.js';
import { User } from '../users/user.entity.js';
import { ChatController } from './chat.controller.js';
import { ChatService } from './chat.service.js';
import { ChatGateway } from './chat.gateway.js';
import { AuthModule } from '../auth/auth.module.js';
import { SupabaseModule } from '../supabase/supabase.module.js';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([Conversation, Message, Product, User]),
    forwardRef(() => AuthModule),
    SupabaseModule,
  ],
  controllers: [ChatController],
  providers: [ChatService, ChatGateway],
  exports: [TypeOrmModule, ChatService, ChatGateway],
})
export class ChatModule {}
