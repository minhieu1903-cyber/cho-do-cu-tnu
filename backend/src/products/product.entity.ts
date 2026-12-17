import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Index, CreateDateColumn } from 'typeorm';
import { User } from '../users/user.entity.js';

export const VALID_PRODUCT_STATUSES = ['Đang bán', 'Đã giữ chỗ', 'Đã bán'] as const;
export type ProductStatus = (typeof VALID_PRODUCT_STATUSES)[number];

@Entity('products')
@Index(['moderationStatus'])
@Index(['category'])
@Index(['campus'])
@Index(['status'])
@Index(['price'])
@Index(['createdAt'])
@Index(['userId'])
@Index(['buyerId'])
export class Product {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  price: number;

  @Column()
  category: string;

  @Column()
  condition: string;

  @Column()
  location: string;

  @Column()
  campus: string;

  @Column()
  sellerName: string;

  @Column({ type: 'varchar', nullable: true })
  sellerPhone: string | null;

  @Column({ type: 'boolean', default: false })
  showPhone: boolean;

  @Column({ type: 'text' })
  description: string;

  @Column('text', { array: true, default: '{}' })
  images: string[];

  @Column({ type: 'varchar', default: 'Đang bán' })
  status: ProductStatus;

  @Column({ default: 'approved' })
  moderationStatus: string;

  @Column({ type: 'text', nullable: true })
  moderationReason: string | null;

  @Column({ type: 'varchar', default: 'none' })
  appealStatus: string;

  @Column({ type: 'text', nullable: true })
  appealReason: string | null;

  @Column({ type: 'text', nullable: true })
  appealNote: string | null;

  @Column({ type: 'timestamp', nullable: true })
  appealedAt: Date | null;

  @Column({ name: 'ai_metadata', type: 'jsonb', nullable: true })
  aiMetadata: Record<string, any> | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => User, (user) => user.products, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ nullable: true })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'buyerId' })
  buyer?: User | null;

  @Column({ type: 'uuid', nullable: true })
  buyerId: string | null;
}
