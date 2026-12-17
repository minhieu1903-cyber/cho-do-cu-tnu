import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { AdminGuard } from '../auth/admin.guard.js';
import { MetaService } from './meta.service.js';
import { CampusType } from './campus.entity.js';

@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminMetaController {
  constructor(private readonly metaService: MetaService) {}

  // ==================== CATEGORIES CRUD ====================

  @Get('categories')
  async getAllCategories() {
    return this.metaService.getAllCategories();
  }

  @Get('categories/:id')
  async getCategoryById(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.metaService.getCategoryById(id);
  }

  @Post('categories')
  async createCategory(
    @Body()
    body: {
      name: string;
      slug?: string;
      icon?: string | null;
      isActive?: boolean;
    },
  ) {
    return this.metaService.createCategory(body);
  }

  @Patch('categories/:id')
  async updateCategory(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body()
    body: {
      name?: string;
      slug?: string;
      icon?: string | null;
      isActive?: boolean;
    },
  ) {
    return this.metaService.updateCategory(id, body);
  }

  @Delete('categories/:id')
  async deleteCategory(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.metaService.deleteCategory(id);
  }

  // ==================== CAMPUSES CRUD ====================

  @Get('campuses')
  async getAllCampuses(@Query('type') type?: string) {
    return this.metaService.getAllCampuses(type);
  }

  @Get('campuses/:id')
  async getCampusById(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.metaService.getCampusById(id);
  }

  @Post('campuses')
  async createCampus(
    @Body()
    body: {
      name: string;
      type?: CampusType;
      address?: string | null;
      isActive?: boolean;
    },
  ) {
    return this.metaService.createCampus(body);
  }

  @Patch('campuses/:id')
  async updateCampus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body()
    body: {
      name?: string;
      type?: CampusType;
      address?: string | null;
      isActive?: boolean;
    },
  ) {
    return this.metaService.updateCampus(id, body);
  }

  @Delete('campuses/:id')
  async deleteCampus(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.metaService.deleteCampus(id);
  }

  // ==================== ADMIN STATS ====================

  @Get('stats')
  async getAdminStats() {
    return this.metaService.getAdminStats();
  }
}
