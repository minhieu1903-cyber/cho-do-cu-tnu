import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../users/user.entity.js';

export type VerificationStatus = 'pending' | 'approved' | 'rejected';

@Entity('student_verifications')
@Index(['userId'])
@Index(['status'])
export class StudentVerification {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'varchar', nullable: true })
  studentId: string | null;

  @Column({ type: 'varchar', nullable: true })
  university: string | null;

  @Column({ type: 'text' })
  cardImagePath: string;

  @Column({ type: 'jsonb', nullable: true })
  ocrResult: Record<string, any> | null;

  @Column({ type: 'varchar', default: 'pending' })
  status: VerificationStatus;

  @Column({ type: 'text', nullable: true })
  adminNote: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
