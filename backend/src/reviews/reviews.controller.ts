import { Controller, Get, Post, Body, Param, Req, UseGuards, ForbiddenException } from '@nestjs/common';
import { ReviewsService } from './reviews.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  async create(
    @Req() req: any,
    @Body() body: { productId: string; rating: number; comment?: string },
  ) {
    if (req.user?.role === 'admin') {
      throw new ForbiddenException('Tài khoản Quản trị viên không tham gia đánh giá giao dịch');
    }
    return this.reviewsService.createReview(req.user.id, body);
  }

  @Get('user/:userId')
  async getByUser(@Param('userId') userId: string) {
    return this.reviewsService.getReviewsByUser(userId);
  }

  @Get('product/:productId')
  @UseGuards(JwtAuthGuard)
  async getByProduct(@Param('productId') productId: string, @Req() req: any) {
    return this.reviewsService.getProductReviewStatus(productId, req.user.id);
  }
}
