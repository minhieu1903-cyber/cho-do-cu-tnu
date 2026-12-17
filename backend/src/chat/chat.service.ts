import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not } from 'typeorm';
import { Conversation } from './conversation.entity.js';
import { Message } from './message.entity.js';
import { Product } from '../products/product.entity.js';
import { User } from '../users/user.entity.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { ChatGateway } from './chat.gateway.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(Conversation)
    private readonly conversationRepository: Repository<Conversation>,
    @InjectRepository(Message)
    private readonly messageRepository: Repository<Message>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly supabaseService: SupabaseService,
    private readonly chatGateway: ChatGateway,
  ) {}

  private assertUuid(value: string, label: string): void {
    if (!value || !UUID_REGEX.test(value)) {
      throw new BadRequestException(`${label} không hợp lệ`);
    }
  }

  private formatUserSummary(user?: User | null) {
    if (!user) return null;
    return {
      id: user.id,
      fullName: user.fullName,
      avatar: user.avatarUrl ?? null,
      isVerified: user.isVerified === true,
    };
  }

  private formatProductSummary(product?: Product | null) {
    if (!product) return null;
    return {
      id: product.id,
      title: product.title,
      price: Number(product.price),
      images: product.images || [],
      status: product.status,
      moderationStatus: product.moderationStatus,
      buyerId: product.buyerId ?? null,
    };
  }

  private formatMessage(message: Message) {
    return {
      id: message.id,
      conversationId: message.conversationId,
      senderId: message.senderId,
      content: message.content,
      imageUrl: message.imageUrl ?? null,
      isRead: message.isRead === true,
      createdAt: message.createdAt,
    };
  }

  private formatConversationForUser(
    conversation: Conversation,
    currentUserId: string,
    lastMessage: Message | null,
    unreadCount: number,
  ) {
    const isBuyer = String(conversation.buyerId) === String(currentUserId);
    const otherUser = isBuyer ? conversation.seller : conversation.buyer;

    return {
      id: conversation.id,
      productId: conversation.productId,
      buyerId: conversation.buyerId,
      sellerId: conversation.sellerId,
      lastMessageText: conversation.lastMessageText ?? null,
      lastMessageAt: conversation.lastMessageAt ?? null,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
      product: this.formatProductSummary(conversation.product),
      otherUser: this.formatUserSummary(otherUser),
      lastMessage: lastMessage ? this.formatMessage(lastMessage) : null,
      unreadCount,
    };
  }

  private async getConversationWithRelations(conversationId: string): Promise<Conversation | null> {
    return this.conversationRepository.findOne({
      where: { id: conversationId },
      relations: ['product', 'buyer', 'seller'],
    });
  }

  private async getUnreadCount(conversationId: string, userId: string): Promise<number> {
    return this.messageRepository.count({
      where: {
        conversationId,
        senderId: Not(userId),
        isRead: false,
      },
    });
  }

  private async getLastMessage(conversationId: string): Promise<Message | null> {
    return this.messageRepository.findOne({
      where: { conversationId },
      order: { createdAt: 'DESC' },
    });
  }

  async createOrGetConversation(userId: string, productId: string) {
    this.assertUuid(productId, 'Mã sản phẩm');

    const product = await this.productRepository.findOne({
      where: { id: productId },
    });
    if (!product) {
      throw new NotFoundException('Không tìm thấy sản phẩm');
    }

    if (!product.userId) {
      throw new BadRequestException('Sản phẩm này chưa có thông tin người bán');
    }

    if (String(product.userId) === String(userId)) {
      throw new BadRequestException('Bạn không thể tự nhắn tin với chính mình');
    }

    let conversation = await this.conversationRepository.findOne({
      where: {
        buyerId: userId,
        sellerId: product.userId,
        productId: product.id,
      },
      relations: ['product', 'buyer', 'seller'],
    });

    if (!conversation) {
      if (product.moderationStatus !== 'approved') {
        throw new BadRequestException('Không thể nhắn tin cho tin đăng chưa được duyệt hoặc đang bị ẩn');
      }
      const seller = await this.userRepository.findOne({
        where: { id: product.userId },
        select: ['id', 'isBanned'],
      });
      if (!seller || seller.isBanned) {
        throw new BadRequestException('Không thể nhắn tin vì tài khoản người bán đã bị khóa');
      }
      const created = this.conversationRepository.create({
        buyerId: userId,
        sellerId: product.userId,
        productId: product.id,
        lastMessageText: null,
        lastMessageAt: null,
      });
      const saved = await this.conversationRepository.save(created);
      conversation = await this.getConversationWithRelations(saved.id);
    }

    const [lastMessage, unreadCount] = await Promise.all([
      this.getLastMessage(conversation.id),
      this.getUnreadCount(conversation.id, userId),
    ]);

    return this.formatConversationForUser(conversation, userId, lastMessage, unreadCount);
  }

  async getConversations(userId: string) {
    const conversations = await this.conversationRepository
      .createQueryBuilder('conversation')
      .leftJoinAndSelect('conversation.product', 'product')
      .leftJoinAndSelect('conversation.buyer', 'buyer')
      .leftJoinAndSelect('conversation.seller', 'seller')
      .where('conversation.buyerId = :userId OR conversation.sellerId = :userId', { userId })
      .orderBy(
        'COALESCE(conversation.lastMessageAt, conversation.updatedAt, conversation.createdAt)',
        'DESC',
      )
      .getMany();

    if (conversations.length === 0) {
      return [];
    }

    const ids = conversations.map((c) => c.id);

    const [unreadRows, lastMessages] = await Promise.all([
      this.messageRepository
        .createQueryBuilder('message')
        .select('message.conversationId', 'conversationId')
        .addSelect('COUNT(message.id)', 'count')
        .where('message.conversationId IN (:...ids)', { ids })
        .andWhere('message.senderId != :userId', { userId })
        .andWhere('message.isRead = false')
        .groupBy('message.conversationId')
        .getRawMany<{ conversationId: string; count: string }>(),
      this.messageRepository
        .createQueryBuilder('message')
        .distinctOn(['message.conversationId'])
        .where('message.conversationId IN (:...ids)', { ids })
        .orderBy('message.conversationId', 'ASC')
        .addOrderBy('message.createdAt', 'DESC')
        .getMany(),
    ]);

    const unreadMap = new Map(unreadRows.map((row) => [row.conversationId, Number(row.count || 0)]));
    const lastMessageMap = new Map(lastMessages.map((msg) => [msg.conversationId, msg]));

    return conversations.map((conversation) =>
      this.formatConversationForUser(
        conversation,
        userId,
        lastMessageMap.get(conversation.id) ?? null,
        unreadMap.get(conversation.id) ?? 0,
      ),
    );
  }

  async getMessages(conversationId: string, userId: string) {
    this.assertUuid(conversationId, 'Mã hội thoại');

    const conversation = await this.conversationRepository.findOne({
      where: { id: conversationId },
      select: ['id', 'buyerId', 'sellerId'],
    });
    if (!conversation) {
      throw new NotFoundException('Không tìm thấy hội thoại');
    }

    if (
      String(conversation.buyerId) !== String(userId) &&
      String(conversation.sellerId) !== String(userId)
    ) {
      throw new ForbiddenException('Bạn không thuộc hội thoại này');
    }

    const updateResult = await this.messageRepository.update(
      {
        conversationId,
        senderId: Not(userId),
        isRead: false,
      },
      { isRead: true },
    );

    if ((updateResult.affected || 0) > 0) {
      this.chatGateway.emitMessagesRead(
        conversationId,
        [conversation.buyerId, conversation.sellerId],
        userId,
      );
    }

    const messages = await this.messageRepository.find({
      where: { conversationId },
      order: { createdAt: 'ASC' },
    });

    return messages.map((msg) => this.formatMessage(msg));
  }

  async sendMessage(
    conversationId: string,
    userId: string,
    rawContent?: string,
    imageFile?: Express.Multer.File,
  ) {
    this.assertUuid(conversationId, 'Mã hội thoại');

    const conversation = await this.getConversationWithRelations(conversationId);
    if (!conversation) {
      throw new NotFoundException('Không tìm thấy hội thoại');
    }

    if (
      String(conversation.buyerId) !== String(userId) &&
      String(conversation.sellerId) !== String(userId)
    ) {
      throw new ForbiddenException('Bạn không thuộc hội thoại này');
    }

    const content = typeof rawContent === 'string' ? rawContent.trim() : '';
    if (!content && !imageFile) {
      throw new BadRequestException('Tin nhắn phải có nội dung văn bản hoặc hình ảnh');
    }

    let imageUrl: string | null = null;
    if (imageFile) {
      imageUrl = await this.supabaseService.uploadChatImage(imageFile);
    }

    const message = this.messageRepository.create({
      conversationId,
      senderId: userId,
      content,
      imageUrl,
      isRead: false,
    });
    const savedMessage = await this.messageRepository.save(message);

    conversation.lastMessageText = content || '[Hình ảnh]';
    conversation.lastMessageAt = savedMessage.createdAt;
    conversation.updatedAt = new Date();
    await this.conversationRepository.save(conversation);

    const formattedMessage = this.formatMessage(savedMessage);
    const participants = [conversation.buyerId, conversation.sellerId];

    this.chatGateway.emitNewMessage(conversationId, participants, formattedMessage);

    const [buyerUnread, sellerUnread] = await Promise.all([
      this.getUnreadCount(conversationId, conversation.buyerId),
      this.getUnreadCount(conversationId, conversation.sellerId),
    ]);

    this.chatGateway.emitConversationUpdated(
      conversation.buyerId,
      this.formatConversationForUser(conversation, conversation.buyerId, savedMessage, buyerUnread),
    );
    this.chatGateway.emitConversationUpdated(
      conversation.sellerId,
      this.formatConversationForUser(conversation, conversation.sellerId, savedMessage, sellerUnread),
    );

    return formattedMessage;
  }

  async notifyProductConversationsUpdated(productId: string): Promise<void> {
    const conversations = await this.conversationRepository.find({
      where: { productId },
      relations: ['product', 'buyer', 'seller'],
    });

    await Promise.all(
      conversations.map(async (conversation) => {
        const [lastMessage, buyerUnread, sellerUnread] = await Promise.all([
          this.getLastMessage(conversation.id),
          this.getUnreadCount(conversation.id, conversation.buyerId),
          this.getUnreadCount(conversation.id, conversation.sellerId),
        ]);

        this.chatGateway.emitConversationUpdated(
          conversation.buyerId,
          this.formatConversationForUser(conversation, conversation.buyerId, lastMessage, buyerUnread),
        );
        this.chatGateway.emitConversationUpdated(
          conversation.sellerId,
          this.formatConversationForUser(conversation, conversation.sellerId, lastMessage, sellerUnread),
        );
      }),
    );
  }
}
