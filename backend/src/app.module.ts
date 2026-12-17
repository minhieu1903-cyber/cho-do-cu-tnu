import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ProductsModule } from './products/products.module.js';
import { UsersModule } from './users/users.module.js';
import { SupabaseModule } from './supabase/supabase.module.js';
import { AiModule } from './ai/ai.module.js';
import { AuthModule } from './auth/auth.module.js';
import { FavoritesModule } from './favorites/favorites.module.js';
import { MetaModule } from './meta/meta.module.js';
import { ChatModule } from './chat/chat.module.js';
import { ReviewsModule } from './reviews/reviews.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        const databaseUrl = configService.get<string>('DATABASE_URL') || '';
        const dbSslEnv = configService.get<string>('DB_SSL');
        const disableSsl =
          dbSslEnv === 'false' ||
          dbSslEnv === '0' ||
          /sslmode=disable/i.test(databaseUrl);

        return {
          type: 'postgres',
          url: databaseUrl,
          autoLoadEntities: true,
          synchronize: true,
          ssl: disableSsl ? false : { rejectUnauthorized: false },
        };
      },
      inject: [ConfigService],
    }),
    SupabaseModule,
    UsersModule,
    ProductsModule,
    AiModule,
    AuthModule,
    FavoritesModule,
    MetaModule,
    ChatModule,
    ReviewsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
