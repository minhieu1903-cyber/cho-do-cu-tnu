import { Controller, Get, Post, Patch, Delete, Body, Param, Query, Req, UseGuards, UploadedFiles, UseInterceptors, BadRequestException, ForbiddenException, ParseUUIDPipe } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ProductsService, ProductWithSellerMeta, ProductListResponse } from './products.service.js';
import { Product } from './product.entity.js';
import { Report } from './report.entity.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard.js';
import { AdminGuard } from '../auth/admin.guard.js';
import { StudentOnlyGuard } from '../auth/student-only.guard.js';
import {
  CreateProductDto,
  UpdateProductDto,
  CreateReportDto,
  SubmitAppealDto,
  UpdateProductStatusDto,
  CompleteTransactionDto,
  ModerateProductDto,
  ResolveAppealDto,
  ResolveReportDto,
} from './dto/product.dto.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  async findAll(
    @Req() req: any,
    @Query('category') category?: string,
    @Query('search') search?: string,
    @Query('campus') campus?: string,
    @Query('location') location?: string,
    @Query('area') area?: string,
    @Query('condition') condition?: string,
    @Query('minPrice') minPrice?: string,
    @Query('maxPrice') maxPrice?: string,
    @Query('status') status?: string,
  ): Promise<ProductListResponse> {
    return await this.productsService.findAll(
      { category, search, campus, location, area, condition, minPrice, maxPrice, status },
      req.user,
    );
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard)
  async findMine(@Req() req: any): Promise<Product[]> {
    const userId = req.user.id;
    return await this.productsService.findMine(userId);
  }

  @Get('admin/moderation')
  @UseGuards(JwtAuthGuard, AdminGuard)
  async getModerationDashboard(@Req() req: any) {
    return await this.productsService.getModerationDashboard(req.user);
  }

  @Get('admin/all')
  @UseGuards(JwtAuthGuard, AdminGuard)
  async getAllProductsForAdmin(@Req() req: any): Promise<ProductWithSellerMeta[]> {
    return await this.productsService.getAllProductsForAdmin(req.user);
  }

  @Get('admin/products/:id')
  @UseGuards(JwtAuthGuard, AdminGuard)
  async getProductForAdmin(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: any): Promise<Product> {
    return await this.productsService.getProductForAdmin(id, req.user);
  }

  @Patch('admin/:id/moderate')
  @UseGuards(JwtAuthGuard, AdminGuard)
  async moderateProduct(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: ModerateProductDto,
    @Req() req: any,
  ): Promise<Product> {
    return await this.productsService.moderateProduct(id, body.status, body.reason, req.user);
  }

  @Patch('admin/:id/appeal')
  @UseGuards(JwtAuthGuard, AdminGuard)
  async resolveAppeal(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: ResolveAppealDto,
    @Req() req: any,
  ): Promise<Product> {
    return await this.productsService.resolveAppeal(id, body.action, body.note, req.user);
  }

  @Patch('admin/reports/:reportId')
  @UseGuards(JwtAuthGuard, AdminGuard)
  async resolveReport(
    @Param('reportId', new ParseUUIDPipe()) reportId: string,
    @Body() body: ResolveReportDto,
  ): Promise<Report> {
    return await this.productsService.resolveReport(reportId, body.action);
  }

  @Delete('admin/:id')
  @UseGuards(JwtAuthGuard, AdminGuard)
  async adminRemove(@Param('id', new ParseUUIDPipe()) id: string): Promise<{ message: string }> {
    return await this.productsService.adminRemove(id);
  }

  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  async findOne(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: any): Promise<ProductWithSellerMeta> {
    return await this.productsService.findOne(id, req.user);
  }

  @Post(':id/report')
  @UseGuards(JwtAuthGuard)
  async createReport(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: CreateReportDto,
    @Req() req: any,
  ): Promise<Report> {
    const user = req.user;
    if (user?.role === 'admin') {
      throw new ForbiddenException(
        'Quản trị viên xử lý trực tiếp tại Bảng Quản trị thay vì gửi báo cáo',
      );
    }
    return await this.productsService.createReport(id, body, user);
  }

  @Post(':id/appeal')
  @UseGuards(JwtAuthGuard)
  async submitAppeal(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: SubmitAppealDto,
    @Req() req: any,
  ): Promise<Product> {
    const userId = req.user.id;
    return await this.productsService.submitAppeal(id, userId, body.reason);
  }

  @Get(':id/buyers')
  @UseGuards(JwtAuthGuard)
  async getPotentialBuyers(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: any) {
    return await this.productsService.getPotentialBuyers(id, req.user.id);
  }

  @Patch(':id/complete')
  @UseGuards(JwtAuthGuard)
  async completeTransaction(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: CompleteTransactionDto,
    @Req() req: any,
  ): Promise<Product> {
    if (req.user?.isBanned) {
      throw new ForbiddenException('Tài khoản của bạn đã bị khóa quyền thao tác tin đăng');
    }
    return await this.productsService.completeTransaction(id, req.user.id, body?.buyerId);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard)
  async updateStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateProductStatusDto,
    @Req() req: any,
  ): Promise<Product> {
    if (req.user?.isBanned) {
      throw new ForbiddenException('Tài khoản của bạn đã bị khóa quyền thao tác tin đăng');
    }
    const userId = req.user.id;
    return await this.productsService.updateStatus(id, body.status, userId, body.buyerId);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  async updateProduct(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateProductDto,
    @Req() req: any,
  ): Promise<Product> {
    if (req.user?.isBanned) {
      throw new ForbiddenException('Tài khoản của bạn đã bị khóa quyền thao tác tin đăng');
    }
    const userId = req.user.id;
    return await this.productsService.updateProduct(id, userId, body);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  async remove(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: any): Promise<{ message: string }> {
    const userId = req.user.id;
    return await this.productsService.remove(id, userId);
  }

  @Post()
  @UseGuards(JwtAuthGuard, StudentOnlyGuard)
  @UseInterceptors(
    FilesInterceptor('images', 10, {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (req, file, cb) => {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
          return cb(new BadRequestException('Chỉ chấp nhận định dạng ảnh image/jpeg, image/png, image/webp'), false);
        }
        cb(null, true);
      },
    }),
  )
  async create(
    @Req() req: any,
    @UploadedFiles() files: Express.Multer.File[],
    @Body() createProductDto: CreateProductDto,
  ): Promise<Product> {
    const user = req.user;
    if (user?.isBanned) {
      throw new ForbiddenException(
        `Tài khoản của bạn đã bị khóa. Lý do: ${user.banReason || 'Vi phạm quy chế'}. Vui lòng liên hệ admin@tnu.edu.vn`,
      );
    }
    return await this.productsService.create(createProductDto, files, user);
  }
}
