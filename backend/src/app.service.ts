import { Injectable } from '@nestjs/common';

@Injectable()
class AppService {
  getHello(): string {
    return 'Chào mừng đến với API Sàn Đồ Cũ Sinh Viên Thái Nguyên (TNU)!';
  }
}
export { AppService };
