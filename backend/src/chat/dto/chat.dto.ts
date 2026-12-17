import { IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateConversationDto {
  @IsUUID(undefined, { message: 'Mã sản phẩm không hợp lệ' })
  productId: string;
}

export class SendMessageDto {
  @IsOptional()
  @IsString({ message: 'Nội dung tin nhắn phải là chuỗi ký tự' })
  content?: string;
}
