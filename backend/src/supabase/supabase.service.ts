import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class SupabaseService {
  private readonly logger = new Logger(SupabaseService.name);
  private supabase: SupabaseClient;
  private readonly defaultProductBucket: string;
  private readonly studentCardsBucket: string;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.get<string>('SUPABASE_URL') || 'https://placeholder.supabase.co';
    const supabaseKey = this.configService.get<string>('SUPABASE_SERVICE_ROLE_KEY') || 'placeholder-key';
    this.defaultProductBucket =
      this.configService.get<string>('SUPABASE_STORAGE_BUCKET') || 'product-images';
    this.studentCardsBucket =
      this.configService.get<string>('SUPABASE_STUDENT_CARDS_BUCKET') || 'student-cards';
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
    return await this.uploadFile(
      this.defaultProductBucket,
      filePath,
      file.buffer,
      file.mimetype || 'image/jpeg',
    );
  }

  async uploadProductImageBuffer(buffer: Buffer, originalname: string, mimetype: string): Promise<string> {
    const fileExt = originalname ? originalname.split('.').pop() : 'jpg';
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}.${fileExt}`;
    const filePath = `products/${fileName}`;
    return await this.uploadFile(
      this.defaultProductBucket,
      filePath,
      buffer,
      mimetype || 'image/jpeg',
    );
  }

  private async uploadStudentCardInternal(
    buffer: Buffer,
    originalname: string,
    mimetype: string,
  ): Promise<string> {
    const fileExt = originalname ? originalname.split('.').pop() : 'jpg';
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}.${fileExt}`;
    const filePath = `cards/${fileName}`;
    const contentType = mimetype || 'image/jpeg';

    const { data, error } = await this.supabase.storage
      .from(this.studentCardsBucket)
      .upload(filePath, buffer, { contentType, upsert: true });

    if (!error && data?.path) {
      return `${this.studentCardsBucket}:${data.path}`;
    }

    // Fallback về bucket mặc định (product-images) nếu chưa tạo bucket student-cards riêng
    this.logger.warn(
      `Không thể upload vào bucket '${this.studentCardsBucket}' (${error?.message || 'unknown'}), chuyển sang fallback bucket '${this.defaultProductBucket}'.`,
    );
    const fallbackPath = `student-cards/${fileName}`;
    const { data: fallbackData, error: fallbackError } = await this.supabase.storage
      .from(this.defaultProductBucket)
      .upload(fallbackPath, buffer, { contentType, upsert: true });

    if (fallbackError || !fallbackData?.path) {
      throw new Error(
        `Supabase student card upload error: ${fallbackError?.message || error?.message || 'Upload failed'}`,
      );
    }

    return `${this.defaultProductBucket}:${fallbackData.path}`;
  }

  async uploadStudentCard(file: Express.Multer.File): Promise<string> {
    return this.uploadStudentCardInternal(
      file.buffer,
      file.originalname || 'card.jpg',
      file.mimetype || 'image/jpeg',
    );
  }

  async uploadStudentCardBuffer(buffer: Buffer, originalname: string, mimetype: string): Promise<string> {
    return this.uploadStudentCardInternal(buffer, originalname, mimetype);
  }

  async createSignedUrl(
    bucket: string,
    path: string,
    expiresInSeconds = 3600,
  ): Promise<string | null> {
    if (!path) return null;
    if (/^https?:\/\//i.test(path)) {
      return path;
    }

    const { data, error } = await this.supabase.storage
      .from(bucket)
      .createSignedUrl(path, expiresInSeconds);

    if (!error && data?.signedUrl) {
      return data.signedUrl;
    }

    this.logger.warn(
      `Không thể tạo Signed URL cho '${bucket}/${path}': ${error?.message || 'unknown'}`,
    );
    return null;
  }

  async getStudentCardSignedUrl(
    cardImagePath?: string | null,
    expiresInSeconds = 3600,
  ): Promise<string | null> {
    if (!cardImagePath) return null;
    if (/^https?:\/\//i.test(cardImagePath)) {
      return cardImagePath;
    }

    let bucket = this.studentCardsBucket;
    let objectPath = cardImagePath;

    const colonIndex = cardImagePath.indexOf(':');
    if (colonIndex > 0) {
      bucket = cardImagePath.slice(0, colonIndex);
      objectPath = cardImagePath.slice(colonIndex + 1);
    }

    const signedUrl = await this.createSignedUrl(bucket, objectPath, expiresInSeconds);
    if (signedUrl) {
      return signedUrl;
    }

    // Nếu không tạo được Signed URL ở bucket ưu tiên, thử bucket fallback rồi fallback về public URL
    if (bucket !== this.defaultProductBucket) {
      const fallbackSigned = await this.createSignedUrl(
        this.defaultProductBucket,
        objectPath,
        expiresInSeconds,
      );
      if (fallbackSigned) {
        return fallbackSigned;
      }
    }

    const { data: publicUrlData } = this.supabase.storage.from(bucket).getPublicUrl(objectPath);
    return publicUrlData?.publicUrl || null;
  }

  async uploadAvatar(userId: string, file: Express.Multer.File): Promise<string> {
    const fileExt = file.originalname ? file.originalname.split('.').pop() : 'jpg';
    const filePath = `avatars/${userId}-${Date.now()}.${fileExt}`;
    return await this.uploadFile(
      this.defaultProductBucket,
      filePath,
      file.buffer,
      file.mimetype || 'image/jpeg',
    );
  }

  async uploadChatImage(file: Express.Multer.File): Promise<string> {
    const fileExt = file.originalname ? file.originalname.split('.').pop() : 'jpg';
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}.${fileExt}`;
    const filePath = `chat/${fileName}`;
    return await this.uploadFile(
      this.defaultProductBucket,
      filePath,
      file.buffer,
      file.mimetype || 'image/jpeg',
    );
  }
}
