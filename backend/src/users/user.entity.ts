import { Entity, PrimaryGeneratedColumn, Column, OneToMany, Index, CreateDateColumn } from 'typeorm';
import { Product } from '../products/product.entity.js';

@Entity('users')
@Index(['role'])
@Index(['isBanned'])
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column()
  passwordHash: string;

  @Column()
  fullName: string;

  @Column({ nullable: true })
  studentId: string;

  @Column({ nullable: true })
  university: string;

  @Column({ nullable: true })
  area: string;

  @Column({ nullable: true })
  phone: string;

  @Column({ nullable: true })
  studentCardPath: string;

  @Column({ type: 'text', nullable: true })
  avatarUrl: string | null;

  @Column({ default: false })
  isVerified: boolean;

  @Column({ type: 'decimal', precision: 3, scale: 2, default: 5.0 })
  rating: number;

  @Column({ default: 'student' })
  role: string;

  @Column({ type: 'boolean', default: false })
  isBanned: boolean;

  @Column({ type: 'text', nullable: true })
  banReason: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @OneToMany(() => Product, (product) => product.user, { cascade: true })
  products: Product[];
}
