import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';
import { Product } from './product.entity.js';
import { Report } from './report.entity.js';
import { User } from '../users/user.entity.js';
import { Conversation } from '../chat/conversation.entity.js';
import { Review } from '../reviews/review.entity.js';
import { SupabaseModule } from '../supabase/supabase.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { AiModule } from '../ai/ai.module.js';
import { ChatModule } from '../chat/chat.module.js';
import { ReviewsModule } from '../reviews/reviews.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Product, User, Report, Conversation, Review]),
    SupabaseModule,
    AuthModule,
    AiModule,
    ChatModule,
    ReviewsModule,
  ],
  controllers: [ProductsController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
