import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from './category.entity.js';
import { Campus } from './campus.entity.js';
import { User } from '../users/user.entity.js';
import { Product } from '../products/product.entity.js';
import { Report } from '../products/report.entity.js';
import { StudentVerification } from '../auth/student-verification.entity.js';
import { MetaService } from './meta.service.js';
import { MetaController } from './meta.controller.js';
import { AdminMetaController } from './admin-meta.controller.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Category,
      Campus,
      User,
      Product,
      Report,
      StudentVerification,
    ]),
    AuthModule,
  ],
  controllers: [MetaController, AdminMetaController],
  providers: [MetaService],
  exports: [MetaService, TypeOrmModule],
})
export class MetaModule {}
