import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';

@Injectable()
export class StudentOnlyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    if (!request.user || request.user.role === 'admin') {
      throw new ForbiddenException('Chức năng này chỉ dành cho tài khoản sinh viên');
    }
    return true;
  }
}
