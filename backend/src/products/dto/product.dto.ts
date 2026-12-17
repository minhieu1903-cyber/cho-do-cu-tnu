import { Transform, Type } from 'class-transformer';
import {
  Allow,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { parseShowPhone, VN_PHONE_REGEX } from '../../common/phone.util.js';
import { ProductStatus, VALID_PRODUCT_STATUSES } from '../product.entity.js';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateProductDto {
  @Transform(trimString)
  @IsString({ message: 'Tiêu đề phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Tiêu đề không được để trống' })
  title: string;

  @Type(() => Number)
  @IsNumber({}, { message: 'Giá sản phẩm phải là số' })
  @Min(1000, { message: 'Giá sản phẩm phải từ 1.000đ đến 500.000.000đ' })
  @Max(500000000, { message: 'Giá sản phẩm phải từ 1.000đ đến 500.000.000đ' })
  price: number;

  @Transform(trimString)
  @IsString({ message: 'Danh mục phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Danh mục không được để trống' })
  category: string;

  @Transform(trimString)
  @IsString({ message: 'Tình trạng phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Tình trạng không được để trống' })
  condition: string;

  @Transform(trimString)
  @IsString({ message: 'Khu vực phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Khu vực không được để trống' })
  location: string;

  @Transform(trimString)
  @IsString({ message: 'Trường/cơ sở phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Trường/cơ sở không được để trống' })
  campus: string;

  @Transform(trimString)
  @IsString({ message: 'Mô tả phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Mô tả không được để trống' })
  description: string;

  @IsOptional()
  @Transform(trimString)
  @ValidateIf((o) => o.sellerPhone !== undefined && o.sellerPhone !== null && o.sellerPhone !== '')
  @Matches(VN_PHONE_REGEX, {
    message: 'Số điện thoại người bán phải gồm đúng 10 chữ số và bắt đầu bằng số 0',
  })
  sellerPhone?: string;

  @IsOptional()
  @Transform(({ value }) => parseShowPhone(value, false))
  @IsBoolean({ message: 'showPhone phải là kiểu boolean' })
  showPhone?: boolean;

  @IsOptional()
  @Allow()
  images?: string | string[];

  @IsOptional()
  @Allow()
  aiMetadata?: Record<string, any> | string | null;
}

export class UpdateProductDto {
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Tiêu đề phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Tiêu đề không được để trống' })
  title?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Giá sản phẩm phải là số' })
  @Min(1000, { message: 'Giá sản phẩm phải từ 1.000đ đến 500.000.000đ' })
  @Max(500000000, { message: 'Giá sản phẩm phải từ 1.000đ đến 500.000.000đ' })
  price?: number;

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Danh mục phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Danh mục không được để trống' })
  category?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Tình trạng phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Tình trạng không được để trống' })
  condition?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Khu vực phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Khu vực không được để trống' })
  location?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Trường/cơ sở phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Trường/cơ sở không được để trống' })
  campus?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Mô tả phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Mô tả không được để trống' })
  description?: string;

  @IsOptional()
  @Transform(trimString)
  @ValidateIf((o) => o.sellerPhone !== undefined && o.sellerPhone !== null && o.sellerPhone !== '')
  @Matches(VN_PHONE_REGEX, {
    message: 'Số điện thoại người bán phải gồm đúng 10 chữ số và bắt đầu bằng số 0',
  })
  sellerPhone?: string | null;

  @IsOptional()
  @Transform(({ value }) => (value === undefined ? undefined : parseShowPhone(value)))
  @IsBoolean({ message: 'showPhone phải là kiểu boolean' })
  showPhone?: boolean;

  @IsOptional()
  @Allow()
  aiMetadata?: Record<string, any> | string | null;
}

export class CreateReportDto {
  @Transform(trimString)
  @IsString({ message: 'Lý do báo cáo phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Lý do báo cáo không được để trống' })
  reason: string;

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Chi tiết báo cáo phải là chuỗi ký tự' })
  details?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Tên người báo cáo phải là chuỗi ký tự' })
  reporterName?: string;
}

export class SubmitAppealDto {
  @Transform(trimString)
  @IsString({ message: 'Lý do kháng cáo phải là chuỗi ký tự' })
  @MinLength(10, { message: 'Lý do kháng cáo phải có ít nhất 10 ký tự' })
  reason: string;
}

export class UpdateProductStatusDto {
  @IsIn(VALID_PRODUCT_STATUSES, {
    message: `Trạng thái không hợp lệ. Chỉ chấp nhận: ${VALID_PRODUCT_STATUSES.join(', ')}`,
  })
  status: ProductStatus;

  @IsOptional()
  @ValidateIf((o) => o.buyerId !== undefined && o.buyerId !== null && o.buyerId !== '')
  @IsUUID(undefined, { message: 'Mã người mua không hợp lệ' })
  buyerId?: string | null;
}

export class CompleteTransactionDto {
  @IsOptional()
  @ValidateIf((o) => o.buyerId !== undefined && o.buyerId !== null && o.buyerId !== '')
  @IsUUID(undefined, { message: 'Mã người mua không hợp lệ' })
  buyerId?: string;
}

export class ModerateProductDto {
  @IsIn(['approved', 'hidden'], {
    message: 'Trạng thái kiểm duyệt không hợp lệ (chỉ chấp nhận approved hoặc hidden)',
  })
  status: 'approved' | 'hidden';

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Lý do phải là chuỗi ký tự' })
  reason?: string;
}

export class ResolveAppealDto {
  @IsIn(['approve', 'reject'], {
    message: 'Hành động xử lý kháng cáo không hợp lệ (chỉ chấp nhận approve hoặc reject)',
  })
  action: 'approve' | 'reject';

  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'Ghi chú phải là chuỗi ký tự' })
  note?: string;
}

export class ResolveReportDto {
  @IsIn(['hide_product', 'dismiss', 'reopen'], {
    message: 'Hành động xử lý báo cáo không hợp lệ (chỉ chấp nhận hide_product, dismiss hoặc reopen)',
  })
  action: 'hide_product' | 'dismiss' | 'reopen';
}
