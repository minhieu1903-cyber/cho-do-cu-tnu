import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Index, CreateDateColumn } from 'typeorm';
import { User } from '../users/user.entity.js';

@Entity('products')
@Index(['category'])
@Index(['campus'])
@Index(['status'])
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

  @Column({ nullable: true })
  sellerPhone: string;

  @Column({ type: 'text' })
  description: string;

  @Column('text', { array: true, default: '{}' })
  images: string[];

  @Column({ default: 'Đang bán' })
  status: string;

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

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => User, (user) => user.products, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ nullable: true })
  userId: string;
}
