import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class SupabaseService {
  private supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.get<string>('SUPABASE_URL') || 'https://placeholder.supabase.co';
    const supabaseKey = this.configService.get<string>('SUPABASE_SERVICE_ROLE_KEY') || 'placeholder-key';
    this.supabase = createClient(supabaseUrl, supabaseKey);
  }

  getClient(): SupabaseClient {
    return this.supabase;
  }

  async uploadFile(bucket: string, path: string, fileBuffer: Buffer, contentType: string): Promise<string> {
    const { data, error } = await this.supabase.storage
      .from(bucket)
      .upload(path, fileBuffer, { contentType, upsert: true });

    if (error) {
      throw new Error(`Supabase upload error: ${error.message}`);
    }

    const { data: publicUrlData } = this.supabase.storage.from(bucket).getPublicUrl(data.path);
    return publicUrlData.publicUrl;
  }

  async uploadProductImage(file: Express.Multer.File): Promise<string> {
    const fileExt = file.originalname ? file.originalname.split('.').pop() : 'jpg';
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}.${fileExt}`;
    const filePath = `products/${fileName}`;
    return await this.uploadFile('product-images', filePath, file.buffer, file.mimetype || 'image/jpeg');
  }

  async uploadProductImageBuffer(buffer: Buffer, originalname: string, mimetype: string): Promise<string> {
    const fileExt = originalname ? originalname.split('.').pop() : 'jpg';
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}.${fileExt}`;
    const filePath = `products/${fileName}`;
    return await this.uploadFile('product-images', filePath, buffer, mimetype || 'image/jpeg');
  }

  async uploadStudentCard(file: Express.Multer.File): Promise<string> {
    const fileExt = file.originalname ? file.originalname.split('.').pop() : 'jpg';
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}.${fileExt}`;
    const filePath = `cards/${fileName}`;
    const { data, error } = await this.supabase.storage
      .from('student-cards')
      .upload(filePath, file.buffer, { contentType: file.mimetype || 'image/jpeg', upsert: true });

    if (error) {
      throw new Error(`Supabase student card upload error: ${error.message}`);
    }
    return data.path;
  }

  async uploadStudentCardBuffer(buffer: Buffer, originalname: string, mimetype: string): Promise<string> {
    const fileExt = originalname ? originalname.split('.').pop() : 'jpg';
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}.${fileExt}`;
    const filePath = `cards/${fileName}`;
    const { data, error } = await this.supabase.storage
      .from('student-cards')
      .upload(filePath, buffer, { contentType: mimetype || 'image/jpeg', upsert: true });

    if (error) {
      throw new Error(`Supabase student card upload error: ${error.message}`);
    }
    return data.path;
  }

  async uploadAvatar(userId: string, file: Express.Multer.File): Promise<string> {
    const fileExt = file.originalname ? file.originalname.split('.').pop() : 'jpg';
    const filePath = `avatars/${userId}-${Date.now()}.${fileExt}`;
    return await this.uploadFile('product-images', filePath, file.buffer, file.mimetype || 'image/jpeg');
  }
}
