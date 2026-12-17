import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not } from 'typeorm';
import { Server, Socket } from 'socket.io';
import { Conversation } from './conversation.entity.js';
import { Message } from './message.entity.js';
import { User } from '../users/user.entity.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getAllowedOrigins(): string[] {
  const raw = process.env.FRONTEND_URL || 'http://localhost:5173';
  const origins = raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return origins.length > 0 ? origins : ['http://localhost:5173'];
}

@WebSocketGateway({
  cors: {
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin) {
        return callback(null, true);
      }
      const normalized = origin.replace(/\/+$/, '');
      if (getAllowedOrigins().includes(normalized)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  },
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(ChatGateway.name);

  @WebSocketServer()
  server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @InjectRepository(Conversation)
    private readonly conversationRepository: Repository<Conversation>,
    @InjectRepository(Message)
    private readonly messageRepository: Repository<Message>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  private extractToken(client: Socket): string | null {
    const authToken = client.handshake?.auth?.token;
    if (typeof authToken !== 'string' || !authToken.trim()) {
      return null;
    }
    return authToken.startsWith('Bearer ') ? authToken.slice(7).trim() : authToken.trim();
  }

  private extractConversationId(payload: any): string | null {
    const raw = typeof payload === 'string' ? payload : payload?.conversationId;
    if (typeof raw !== 'string' || !UUID_REGEX.test(raw)) {
      return null;
    }
    return raw;
  }

  private async getAuthorizedConversation(
    conversationId: string,
    userId: string,
  ): Promise<Conversation | null> {
    const conversation = await this.conversationRepository.findOne({
      where: { id: conversationId },
      select: ['id', 'buyerId', 'sellerId'],
    });
    if (!conversation) return null;
    if (String(conversation.buyerId) !== String(userId) && String(conversation.sellerId) !== String(userId)) {
      return null;
    }
    return conversation;
  }

  async handleConnection(client: Socket) {
    const token = this.extractToken(client);
    if (!token) {
      this.logger.warn(`Socket ${client.id} thiếu token xác thực, ngắt kết nối.`);
      client.disconnect(true);
      return;
    }

    try {
      const secret =
        this.configService.get<string>('JWT_SECRET') ||
        'super-secret-jwt-key-change-in-production';
      const payload = await this.jwtService.verifyAsync<{ sub?: string; email?: string }>(token, {
        secret,
      });

      if (!payload?.sub) {
        client.disconnect(true);
        return;
      }

      const userId = String(payload.sub);
      if (!UUID_REGEX.test(userId)) {
        client.disconnect(true);
        return;
      }

      const user = await this.userRepository.findOne({
        where: { id: userId },
        select: ['id', 'isBanned'],
      });
      if (!user || user.isBanned) {
        this.logger.warn(`Socket ${client.id} thuộc tài khoản không tồn tại hoặc đã bị khóa (${userId}), ngắt kết nối.`);
        client.disconnect(true);
        return;
      }

      client.data.userId = userId;
      await client.join(`user:${userId}`);
      this.logger.debug(`Socket ${client.id} đã kết nối và join phòng user:${userId}`);
    } catch {
      this.logger.warn(`Socket ${client.id} có token không hợp lệ, ngắt kết nối.`);
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.debug(`Socket ${client.id} đã ngắt kết nối`);
  }

  disconnectUser(userId: string) {
    if (!this.server || !userId) return;
    this.logger.warn(`Ngắt toàn bộ kết nối WebSocket của người dùng bị khóa: ${userId}`);
    this.server.in(`user:${userId}`).disconnectSockets(true);
  }

  @SubscribeMessage('join_conversation')
  async handleJoinConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId?: string } | string,
  ) {
    const userId = client.data?.userId as string | undefined;
    const conversationId = this.extractConversationId(payload);
    if (!userId || !conversationId) {
      return { ok: false, message: 'Dữ liệu không hợp lệ' };
    }

    const conversation = await this.getAuthorizedConversation(conversationId, userId);
    if (!conversation) {
      return { ok: false, message: 'Không có quyền truy cập hội thoại này' };
    }

    await client.join(`conversation:${conversationId}`);
    return { ok: true, conversationId };
  }

  @SubscribeMessage('leave_conversation')
  async handleLeaveConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId?: string } | string,
  ) {
    const conversationId = this.extractConversationId(payload);
    if (!conversationId) {
      return { ok: false, message: 'Mã hội thoại không hợp lệ' };
    }

    await client.leave(`conversation:${conversationId}`);
    return { ok: true, conversationId };
  }

  @SubscribeMessage('mark_read')
  async handleMarkRead(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId?: string } | string,
  ) {
    const userId = client.data?.userId as string | undefined;
    const conversationId = this.extractConversationId(payload);
    if (!userId || !conversationId) {
      return { ok: false, message: 'Dữ liệu không hợp lệ' };
    }

    const conversation = await this.getAuthorizedConversation(conversationId, userId);
    if (!conversation) {
      return { ok: false, message: 'Không có quyền truy cập hội thoại này' };
    }

    const result = await this.messageRepository.update(
      {
        conversationId,
        senderId: Not(userId),
        isRead: false,
      },
      { isRead: true },
    );

    const updatedCount = result.affected || 0;
    if (updatedCount > 0) {
      this.emitMessagesRead(
        conversationId,
        [conversation.buyerId, conversation.sellerId],
        userId,
      );
    }

    return { ok: true, conversationId, updatedCount };
  }

  emitNewMessage(conversationId: string, participantIds: string[], message: any) {
    if (!this.server) return;
    const rooms = Array.from(
      new Set([
        `conversation:${conversationId}`,
        ...participantIds.map((id) => `user:${id}`),
      ]),
    );
    this.server.to(rooms).emit('new_message', message);
  }

  emitConversationUpdated(userId: string, conversation: any) {
    if (!this.server) return;
    this.server.to(`user:${userId}`).emit('conversation_updated', conversation);
  }

  emitModerationUpdated(userId?: string | null, payload?: Record<string, any>) {
    if (!this.server || !userId) return;
    this.server.to(`user:${userId}`).emit('moderation_updated', {
      ...(payload || {}),
      updatedAt: new Date().toISOString(),
    });
  }

  emitMessagesRead(conversationId: string, participantIds: string[], readerId: string) {
    if (!this.server) return;
    const rooms = Array.from(
      new Set([
        `conversation:${conversationId}`,
        ...participantIds.map((id) => `user:${id}`),
      ]),
    );
    this.server.to(rooms).emit('messages_read', {
      conversationId,
      readerId,
      readAt: new Date().toISOString(),
    });
  }
}
