import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { VN_PHONE_REGEX } from '../../common/phone.util.js';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class RegisterDto {
  @Transform(trimString)
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;

  @IsString({ message: 'Mật khẩu phải là chuỗi ký tự' })
  @MinLength(6, { message: 'Mật khẩu phải có ít nhất 6 ký tự' })
  password: string;

  @Transform(trimString)
  @IsString({ message: 'Họ tên phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Họ tên không được để trống' })
  fullName: string;

  @IsOptional()
  @Transform(trimString)
  @ValidateIf((o) => o.phone !== undefined && o.phone !== null && o.phone !== '')
  @Matches(VN_PHONE_REGEX, {
    message: 'Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng số 0',
  })
  phone?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Trường đại học phải là chuỗi ký tự' })
  university?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Khu vực phải là chuỗi ký tự' })
  area?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Mã số sinh viên phải là chuỗi ký tự' })
  studentId?: string;
}

export class LoginDto {
  @Transform(trimString)
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;

  @IsString({ message: 'Mật khẩu phải là chuỗi ký tự' })
  @MinLength(6, { message: 'Mật khẩu phải có ít nhất 6 ký tự' })
  password: string;
}

export class UpdateProfileDto {
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Họ tên phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Họ tên không được để trống' })
  fullName?: string;

  @IsOptional()
  @Transform(trimString)
  @ValidateIf((o) => o.phone !== undefined && o.phone !== null && o.phone !== '')
  @Matches(VN_PHONE_REGEX, {
    message: 'Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng số 0',
  })
  phone?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Trường đại học phải là chuỗi ký tự' })
  university?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Khu vực phải là chuỗi ký tự' })
  area?: string;
}

export class SetBanStatusDto {
  @IsBoolean({ message: 'Trạng thái khóa (isBanned) phải là kiểu boolean' })
  isBanned: boolean;

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Lý do khóa phải là chuỗi ký tự' })
  banReason?: string;
}

export class ReviewVerificationDto {
  @IsIn(['approved', 'rejected'], {
    message: 'Trạng thái duyệt không hợp lệ (chỉ chấp nhận approved hoặc rejected)',
  })
  status: 'approved' | 'rejected';

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Ghi chú quản trị viên phải là chuỗi ký tự' })
  adminNote?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Lý do phải là chuỗi ký tự' })
  reason?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Mã số sinh viên phải là chuỗi ký tự' })
  studentId?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Trường đại học phải là chuỗi ký tự' })
  university?: string;
}
