import { Controller, Get, Query } from '@nestjs/common';
import { MetaService } from './meta.service.js';

@Controller('meta')
export class MetaController {
  constructor(private readonly metaService: MetaService) {}

  @Get('categories')
  async getActiveCategories() {
    return this.metaService.getActiveCategories();
  }

  @Get('campuses')
  async getActiveCampuses(@Query('type') type?: string) {
    return this.metaService.getActiveCampuses(type);
  }
}
