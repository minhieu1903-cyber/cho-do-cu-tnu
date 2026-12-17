import { Controller, Get, Post, Param, Req, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { StudentOnlyGuard } from '../auth/student-only.guard.js';
import { FavoritesService } from './favorites.service.js';

@Controller('favorites')
@UseGuards(JwtAuthGuard)
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @Get()
  async getMyFavorites(@Req() req: any) {
    return this.favoritesService.getMyFavorites(req.user.id, req.user);
  }

  @Post(':productId/toggle')
  @UseGuards(StudentOnlyGuard)
  async toggleFavorite(
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @Req() req: any,
  ) {
    return this.favoritesService.toggleFavorite(req.user.id, productId);
  }
}
