import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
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

  getDefaultProductBucket(): string {
    return this.defaultProductBucket;
  }

  getStudentCardsBucket(): string {
    return this.studentCardsBucket;
  }

  async deleteFiles(bucket: string, paths: string[]): Promise<void> {
    if (!bucket || !Array.isArray(paths) || paths.length === 0) return;
    const cleanPaths = Array.from(
      new Set(
        paths
          .filter((p): p is string => typeof p === 'string')
          .map((p) => p.trim().replace(/^\/+/, ''))
          .filter(Boolean),
      ),
    );
    if (cleanPaths.length === 0) return;

    try {
      const { error } = await this.supabase.storage.from(bucket).remove(cleanPaths);
      if (error) {
        this.logger.warn(
          `Không thể xóa ${cleanPaths.length} file trong bucket '${bucket}': ${error.message}`,
        );
      }
    } catch (err: any) {
      this.logger.warn(
        `Lỗi ngoại lệ khi xóa ${cleanPaths.length} file trong bucket '${bucket}': ${err?.message || err}`,
      );
    }
  }

  extractStorageRef(
    ref?: string | null,
    defaultBucket?: string,
  ): { bucket: string; path: string } | null {
    if (!ref || typeof ref !== 'string') return null;
    const trimmed = ref.trim();
    if (!trimmed) return null;

    if (/^https?:\/\//i.test(trimmed)) {
      try {
        const parsed = new URL(trimmed);
        const match = parsed.pathname.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/(.+)$/);
        if (match && match[1] && match[2]) {
          return {
            bucket: decodeURIComponent(match[1]),
            path: decodeURIComponent(match[2]).replace(/^\/+/, ''),
          };
        }
      } catch {
        return null;
      }
      return null;
    }

    const colonIndex = trimmed.indexOf(':');
    if (colonIndex > 0) {
      const bucket = trimmed.slice(0, colonIndex).trim();
      const path = trimmed.slice(colonIndex + 1).trim().replace(/^\/+/, '');
      if (bucket && path) {
        return { bucket, path };
      }
    }

    if (defaultBucket) {
      return { bucket: defaultBucket, path: trimmed.replace(/^\/+/, '') };
    }
    return null;
  }

  async deleteFilesByRefs(
    refs: (string | null | undefined)[],
    defaultBucket?: string,
  ): Promise<void> {
    if (!Array.isArray(refs) || refs.length === 0) return;
    const grouped = new Map<string, string[]>();
    for (const ref of refs) {
      const parsed = this.extractStorageRef(ref, defaultBucket);
      if (!parsed) continue;
      const list = grouped.get(parsed.bucket) || [];
      list.push(parsed.path);
      grouped.set(parsed.bucket, list);
    }
    await Promise.all(
      Array.from(grouped.entries()).map(([bucket, paths]) => this.deleteFiles(bucket, paths)),
    );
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

    this.logger.error(
      `Không thể upload ảnh thẻ sinh viên vào bucket private '${this.studentCardsBucket}': ${error?.message || 'unknown'}`,
    );
    throw new ServiceUnavailableException(
      'Hệ thống lưu trữ thẻ sinh viên đang gián đoạn, vui lòng thử lại sau',
    );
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

    this.logger.error(
      `Không thể tạo Signed URL cho ảnh thẻ sinh viên '${bucket}/${objectPath}' từ bucket private.`,
    );
    throw new ServiceUnavailableException(
      'Hệ thống lưu trữ thẻ sinh viên đang gián đoạn, vui lòng thử lại sau',
    );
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
    const filePath = `chat-images/${fileName}`;
    return await this.uploadFile(
      this.defaultProductBucket,
      filePath,
      file.buffer,
      file.mimetype || 'image/jpeg',
    );
  }
}
