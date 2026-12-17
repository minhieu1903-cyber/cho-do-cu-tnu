import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Review } from './review.entity.js';
import { Product } from '../products/product.entity.js';
import { User } from '../users/user.entity.js';
import { ReviewsController } from './reviews.controller.js';
import { ReviewsService } from './reviews.service.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [TypeOrmModule.forFeature([Review, Product, User]), AuthModule],
  controllers: [ReviewsController],
  providers: [ReviewsService],
  exports: [TypeOrmModule, ReviewsService],
})
export class ReviewsModule {}
