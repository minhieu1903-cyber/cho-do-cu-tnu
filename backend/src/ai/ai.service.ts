import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { GoogleGenAI, Type, Schema } from '@google/genai';
import { Product } from '../products/product.entity.js';
import { AiChatMessage } from './ai-chat-message.entity.js';
import { Category } from '../meta/category.entity.js';
import { Campus } from '../meta/campus.entity.js';

export interface ExternalMarketSource {
  title: string;
  url: string;
}

export interface ExternalMarketData {
  minPrice?: number;
  maxPrice?: number;
  summary: string;
  sources: ExternalMarketSource[];
}

export interface InternalMarketSample {
  id: string;
  title: string;
  price: number;
  status: string;
  condition: string;
  image: string | null;
}

export interface InternalMarketStats {
  comparableCount: number;
  minPrice: number | null;
  avgPrice: number | null;
  maxPrice: number | null;
  internalSamples: InternalMarketSample[];
}

export type AiPricingProvider = 'gemini' | 'groq' | 'fallback';

const VIETNAMESE_STOPWORDS = new Set([
  'bán', 'ban', 'thanh', 'lý', 'ly', 'cần', 'can', 'mua', 'đồ', 'do', 'cũ', 'cu',
  'mới', 'moi', 'cho', 'sinh', 'viên', 'vien', 'tại', 'tai', 'khu', 'trọ', 'tro',
  'giá', 'gia', 'rẻ', 're', 'gấp', 'gap', 'nhượng', 'nhuong', 'lại', 'lai', 'còn',
  'con', 'dùng', 'dung', 'tốt', 'tot', 'đẹp', 'dep', 'của', 'cua', 'và', 'va', 'có',
]);

const DEFAULT_CATEGORIES = [
  'Giáo trình/Sách',
  'Đồ phòng trọ',
  'Bàn ghế',
  'Xe đạp',
  'Đồ điện tử',
  'Thời trang',
];

const DEFAULT_UNIVERSITIES = [
  'ĐH CNTT&TT - ICTU',
  'ĐH Kinh tế & QTKD - TUEBA',
  'ĐH Sư phạm - TNUE',
  'ĐH Khoa học - TNUS',
  'ĐH Y Dược - TUMP',
  'ĐH Nông Lâm - TUAF',
  'ĐH Kỹ thuật Công nghiệp - TNUT',
];

const DEFAULT_AREAS = ['Quyết Thắng', 'Tân Thịnh', 'Quang Trung', 'Z115', 'Thịnh Đán'];

@Injectable()
export class AiService {
  private ai: GoogleGenAI;
  private defaultModel = 'gemini-3.5-flash-lite';
  private defaultGroqModel = 'llama-3.3-70b-versatile';
  private metaCache: {
    expiresAt: number;
    categories: string[];
    universities: string[];
    areas: string[];
  } | null = null;

  constructor(
    private configService: ConfigService,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(AiChatMessage)
    private readonly chatMessageRepository: Repository<AiChatMessage>,
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
    @InjectRepository(Campus)
    private readonly campusRepository: Repository<Campus>,
  ) {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    this.ai = new GoogleGenAI({ apiKey: apiKey || '' });
  }

  private async getActiveMeta(): Promise<{
    categories: string[];
    universities: string[];
    areas: string[];
  }> {
    if (this.metaCache && this.metaCache.expiresAt > Date.now()) {
      return {
        categories: this.metaCache.categories,
        universities: this.metaCache.universities,
        areas: this.metaCache.areas,
      };
    }

    try {
      const [catRows, campusRows] = await Promise.all([
        this.categoryRepository.find({
          where: { isActive: true },
          order: { createdAt: 'ASC' },
          select: ['name'],
        }),
        this.campusRepository.find({
          where: { isActive: true },
          order: { createdAt: 'ASC' },
          select: ['name', 'type'],
        }),
      ]);

      const categories = catRows.map((c) => c.name?.trim()).filter(Boolean);
      const universities = campusRows
        .filter((c) => c.type === 'university')
        .map((c) => c.name?.trim())
        .filter(Boolean);
      const areas = campusRows
        .filter((c) => c.type === 'area')
        .map((c) => c.name?.trim())
        .filter(Boolean);

      const resolved = {
        categories: categories.length > 0 ? categories : DEFAULT_CATEGORIES,
        universities: universities.length > 0 ? universities : DEFAULT_UNIVERSITIES,
        areas: areas.length > 0 ? areas : DEFAULT_AREAS,
      };
      this.metaCache = { ...resolved, expiresAt: Date.now() + 60_000 };
      return resolved;
    } catch {
      return {
        categories: DEFAULT_CATEGORIES,
        universities: DEFAULT_UNIVERSITIES,
        areas: DEFAULT_AREAS,
      };
    }
  }

  private readonly geminiTimeoutMs = 15000;

  private async withTimeout<T>(promise: Promise<T>, ms = this.geminiTimeoutMs, label = 'Gemini API'): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        promise,
        new Promise<T>((_, reject) => {
          timer = setTimeout(() => {
            reject(new Error(`${label} timed out after ${ms}ms`));
          }, ms);
        }),
      ]);
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    }
  }

  private toPositivePrice(value: unknown): number | undefined {
    if (value === null || value === undefined || value === '') return undefined;
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) return undefined;
    return Math.round(num);
  }

  private formatVnd(value: number): string {
    return `${Math.round(value).toLocaleString('vi-VN')}đ`;
  }

  private extractTitleKeywords(title?: string): string[] {
    if (!title || !title.trim()) return [];
    const tokens = title
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((tok) => tok.length >= 2 && !VIETNAMESE_STOPWORDS.has(tok));
    return Array.from(new Set(tokens)).slice(0, 3);
  }

  private async getComparableStats(category?: string, title?: string): Promise<InternalMarketStats> {
    const empty: InternalMarketStats = {
      comparableCount: 0,
      minPrice: null,
      avgPrice: null,
      maxPrice: null,
      internalSamples: [],
    };

    try {
      const cleanCategory = category?.trim();
      const keywords = this.extractTitleKeywords(title);

      const applyFilters = <T extends ReturnType<Repository<Product>['createQueryBuilder']>>(
        qb: T,
        useCategory: boolean,
        useKeywords: boolean,
      ): T => {
        qb.where('product.moderationStatus = :modStatus', { modStatus: 'approved' }).andWhere(
          'CAST(product.price AS DOUBLE PRECISION) > 0',
        );

        if (useCategory && cleanCategory) {
          qb.andWhere('LOWER(product.category) = LOWER(:category)', { category: cleanCategory });
        }

        if (useKeywords && keywords.length > 0) {
          const conditions = keywords.map((_, idx) => `LOWER(product.title) LIKE :kw${idx}`);
          const params: Record<string, string> = {};
          keywords.forEach((kw, idx) => {
            params[`kw${idx}`] = `%${kw}%`;
          });
          qb.andWhere(`(${conditions.join(' OR ')})`, params);
        }

        return qb;
      };

      const runQuery = async (useCategory: boolean, useKeywords: boolean): Promise<InternalMarketStats> => {
        const qb = applyFilters(
          this.productRepository
            .createQueryBuilder('product')
            .select('COUNT(*)', 'count')
            .addSelect('MIN(CAST(product.price AS DOUBLE PRECISION))', 'minPrice')
            .addSelect('AVG(CAST(product.price AS DOUBLE PRECISION))', 'avgPrice')
            .addSelect('MAX(CAST(product.price AS DOUBLE PRECISION))', 'maxPrice'),
          useCategory,
          useKeywords,
        );

        const raw = await qb.getRawOne<{
          count?: string;
          minPrice?: string | null;
          avgPrice?: string | null;
          maxPrice?: string | null;
        }>();

        const count = Number(raw?.count || 0);
        if (!Number.isFinite(count) || count <= 0) {
          return empty;
        }

        const avgPrice = this.toPositivePrice(raw?.avgPrice) ?? null;

        const samplesQb = applyFilters(
          this.productRepository
            .createQueryBuilder('product')
            .select('product.id', 'id')
            .addSelect('product.title', 'title')
            .addSelect('product.price', 'price')
            .addSelect('product.status', 'status')
            .addSelect('product.condition', 'condition')
            .addSelect('product.images', 'images'),
          useCategory,
          useKeywords,
        );

        if (keywords.length > 0) {
          const scoreExpr = keywords
            .map((_, idx) => `CASE WHEN LOWER(product.title) LIKE :skw${idx} THEN 1 ELSE 0 END`)
            .join(' + ');
          const scoreParams: Record<string, string> = {};
          keywords.forEach((kw, idx) => {
            scoreParams[`skw${idx}`] = `%${kw}%`;
          });
          samplesQb.addSelect(`(${scoreExpr})`, 'kw_score').setParameters(scoreParams);
          samplesQb.addOrderBy('kw_score', 'DESC');
        }

        if (avgPrice !== null) {
          samplesQb
            .addSelect('ABS(CAST(product.price AS DOUBLE PRECISION) - :avgPrice)', 'price_diff')
            .setParameter('avgPrice', avgPrice);
          samplesQb.addOrderBy('price_diff', 'ASC');
        }

        samplesQb.addOrderBy('product.createdAt', 'DESC').limit(3);

        const rawSamples = await samplesQb.getRawMany<{
          id: string;
          title: string;
          price: string | number;
          status: string;
          condition: string;
          images: string[] | null;
        }>();

        const internalSamples: InternalMarketSample[] = rawSamples
          .filter((row) => row?.id && row?.title)
          .map((row) => ({
            id: String(row.id),
            title: String(row.title).trim(),
            price: this.toPositivePrice(row.price) ?? Math.max(0, Math.round(Number(row.price) || 0)),
            status: typeof row.status === 'string' && row.status.trim() ? row.status.trim() : 'Đang bán',
            condition:
              typeof row.condition === 'string' && row.condition.trim()
                ? row.condition.trim()
                : 'Đã qua sử dụng',
            image:
              Array.isArray(row.images) && typeof row.images[0] === 'string' && row.images[0].trim()
                ? row.images[0].trim()
                : null,
          }));

        return {
          comparableCount: Math.floor(count),
          minPrice: this.toPositivePrice(raw?.minPrice) ?? null,
          avgPrice,
          maxPrice: this.toPositivePrice(raw?.maxPrice) ?? null,
          internalSamples,
        };
      };

      if (cleanCategory && keywords.length > 0) {
        const narrowed = await runQuery(true, true);
        if (narrowed.comparableCount >= 2) {
          return narrowed;
        }
      }

      if (cleanCategory) {
        const byCategory = await runQuery(true, false);
        if (byCategory.comparableCount > 0) {
          return byCategory;
        }
      }

      if (keywords.length > 0) {
        return await runQuery(false, true);
      }

      return empty;
    } catch {
      return empty;
    }
  }

  private extractGroundingSources(response: any, maxSources = 3): ExternalMarketSource[] {
    const groundingChunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks;
    const sources: ExternalMarketSource[] = [];
    const seen = new Set<string>();

    if (!Array.isArray(groundingChunks)) {
      return sources;
    }

    for (const chunk of groundingChunks) {
      const rawUrl = chunk?.web?.uri;
      if (typeof rawUrl !== 'string') continue;
      const url = rawUrl.trim();
      if (!/^https?:\/\//i.test(url)) continue;
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(url);
      } catch {
        continue;
      }
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') continue;
      const dedupeKey = parsedUrl.toString().replace(/\/+$/, '').toLowerCase();
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      const rawTitle =
        typeof chunk?.web?.title === 'string' && chunk.web.title.trim()
          ? chunk.web.title.trim()
          : parsedUrl.hostname;
      sources.push({ title: rawTitle, url });
      if (sources.length >= maxSources) break;
    }

    return sources;
  }

  private async callGroqFallback(systemInstruction: string, prompt: string): Promise<{ text: string; model: string } | null> {
    const groqKey = this.configService.get<string>('GROQ_API_KEY');
    if (!groqKey || !groqKey.trim()) return null;

    const groqModel = this.configService.get<string>('GROQ_MODEL') || this.defaultGroqModel;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey.trim()}`,
        },
        body: JSON.stringify({
          model: groqModel,
          temperature: 0.2,
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: prompt },
          ],
        }),
        signal: controller.signal,
      });

      if (!res.ok) return null;
      const data: any = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      if (typeof text === 'string' && text.trim()) {
        return { text, model: groqModel };
      }
      return null;
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  private async callPricingModelWithFallback(
    contents: any[],
    systemInstructionSearch: string,
    systemInstructionPlain: string,
    promptTextForGroq: string,
  ): Promise<{
    text: string;
    response: any;
    provider: AiPricingProvider;
    model: string;
    usedSearchGrounding: boolean;
  } | null> {
    const modelName = this.configService.get<string>('GEMINI_MODEL') || this.defaultModel;
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');

    if (apiKey && apiKey.trim()) {
      // 1. Gemini + Google Search Grounding
      try {
        const response = await this.withTimeout(
          this.ai.models.generateContent({
            model: modelName,
            contents,
            config: {
              tools: [{ googleSearch: {} }],
              systemInstruction: systemInstructionSearch,
            },
          }),
          this.geminiTimeoutMs,
          'Gemini pricing (search)',
        );
        if (response?.text && response.text.trim()) {
          return {
            text: response.text,
            response,
            provider: 'gemini',
            model: modelName,
            usedSearchGrounding: true,
          };
        }
      } catch {
        // Fallback to plain Gemini below
      }

      // 2. Plain Gemini (without Search Grounding)
      try {
        const response = await this.withTimeout(
          this.ai.models.generateContent({
            model: modelName,
            contents,
            config: {
              systemInstruction: systemInstructionPlain,
            },
          }),
          this.geminiTimeoutMs,
          'Gemini pricing (plain)',
        );
        if (response?.text && response.text.trim()) {
          return {
            text: response.text,
            response,
            provider: 'gemini',
            model: modelName,
            usedSearchGrounding: false,
          };
        }
      } catch {
        // Fallback to Groq below
      }
    }

    // 3. Groq fallback (if GROQ_API_KEY is configured)
    const groqRes = await this.callGroqFallback(systemInstructionPlain, promptTextForGroq);
    if (groqRes) {
      return {
        text: groqRes.text,
        response: null,
        provider: 'groq',
        model: groqRes.model,
        usedSearchGrounding: false,
      };
    }

    return null;
  }

  private parseJsonSafely(text?: string | null): Record<string, any> | null {
    if (!text || typeof text !== 'string') return null;
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : text);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }

  private buildExternalMarket(
    rawExternal: any,
    sources: ExternalMarketSource[],
    usedSearchGrounding: boolean,
  ): ExternalMarketData | null {
    const obj = rawExternal && typeof rawExternal === 'object' ? rawExternal : {};
    let minPrice = this.toPositivePrice(obj.minPrice);
    let maxPrice = this.toPositivePrice(obj.maxPrice);
    if (minPrice && maxPrice && minPrice > maxPrice) {
      [minPrice, maxPrice] = [maxPrice, minPrice];
    }
    const summary = typeof obj.summary === 'string' && obj.summary.trim() ? obj.summary.trim() : '';
    const trimmedSources = usedSearchGrounding ? sources.slice(0, 3) : [];

    if (!minPrice && !maxPrice && !summary && trimmedSources.length === 0) {
      return null;
    }

    return {
      ...(minPrice !== undefined ? { minPrice } : {}),
      ...(maxPrice !== undefined ? { maxPrice } : {}),
      summary:
        summary ||
        (usedSearchGrounding
          ? 'Đã tham chiếu mặt bằng giá đồ cũ/mới từ các sàn và cửa hàng trực tuyến tại Việt Nam.'
          : 'Ước lượng tham khảo dựa trên tri thức thị trường của mô hình AI.'),
      sources: trimmedSources,
    };
  }

  private getConditionFactor(condition?: string): number {
    const lower = (condition || '').toLowerCase();
    if (lower.includes('99') || lower.includes('98') || lower.includes('likenew') || lower.includes('fullbox')) {
      return 0.84;
    }
    if (lower.includes('95') || lower.includes('90') || lower.includes('ít dùng')) {
      return 0.75;
    }
    if (lower.includes('85') || lower.includes('80') || lower.includes('đã qua sử dụng')) {
      return 0.62;
    }
    if (lower.includes('cũ') || lower.includes('trầy') || lower.includes('60') || lower.includes('70')) {
      return 0.48;
    }
    return 0.7;
  }

  private normalizeSuggestedPrices(
    parsed: Record<string, any> | null,
    internalStats: InternalMarketStats,
    externalMarket: ExternalMarketData | null,
    condition?: string,
    originalPrice?: number,
  ): { suggestedMin: number; suggestedMax: number; suggestedPrice: number } {
    let suggestedMin = this.toPositivePrice(parsed?.suggestedMin ?? parsed?.priceRange?.min);
    let suggestedMax = this.toPositivePrice(parsed?.suggestedMax ?? parsed?.priceRange?.max);
    let suggestedPrice = this.toPositivePrice(parsed?.suggestedPrice);

    if (!suggestedPrice && suggestedMin && suggestedMax) {
      suggestedPrice = Math.round((suggestedMin + suggestedMax) / 2);
    }

    if (!suggestedPrice) {
      if (internalStats.avgPrice && externalMarket?.minPrice && externalMarket?.maxPrice) {
        const extMid = Math.round((externalMarket.minPrice + externalMarket.maxPrice) / 2);
        suggestedPrice = Math.round((internalStats.avgPrice + extMid) / 2);
      } else if (internalStats.avgPrice) {
        suggestedPrice = internalStats.avgPrice;
      } else if (externalMarket?.minPrice && externalMarket?.maxPrice) {
        suggestedPrice = Math.round((externalMarket.minPrice + externalMarket.maxPrice) / 2);
      } else if (originalPrice && originalPrice > 0) {
        suggestedPrice = Math.round(originalPrice * this.getConditionFactor(condition));
      } else {
        suggestedPrice = 100000;
      }
    }

    if (!suggestedMin) {
      suggestedMin = Math.max(1000, Math.round(suggestedPrice * 0.85));
    }
    if (!suggestedMax) {
      suggestedMax = Math.max(suggestedMin, Math.round(suggestedPrice * 1.15));
    }
    if (suggestedMin > suggestedMax) {
      [suggestedMin, suggestedMax] = [suggestedMax, suggestedMin];
    }
    if (suggestedPrice < suggestedMin) {
      suggestedPrice = suggestedMin;
    } else if (suggestedPrice > suggestedMax) {
      suggestedPrice = suggestedMax;
    }

    return { suggestedMin, suggestedMax, suggestedPrice };
  }

  private buildHybridExplanation(
    rawExplanation: unknown,
    internalStats: InternalMarketStats,
    externalMarket: ExternalMarketData | null,
    prices: { suggestedMin: number; suggestedMax: number; suggestedPrice: number },
  ): string {
    if (typeof rawExplanation === 'string' && rawExplanation.trim()) {
      return rawExplanation.trim();
    }

    const parts: string[] = [];
    if (internalStats.comparableCount > 0 && internalStats.avgPrice) {
      parts.push(
        `Nội bộ Chợ TNU có ${internalStats.comparableCount} tin cùng loại (từ ${internalStats.minPrice ? this.formatVnd(internalStats.minPrice) : '—'} đến ${internalStats.maxPrice ? this.formatVnd(internalStats.maxPrice) : '—'}, trung bình ${this.formatVnd(internalStats.avgPrice)}).`,
      );
    } else {
      parts.push('Nội bộ Chợ TNU hiện chưa có đủ tin cùng loại để đối chiếu.');
    }

    if (externalMarket?.minPrice || externalMarket?.maxPrice) {
      const rangeText =
        externalMarket.minPrice && externalMarket.maxPrice
          ? `${this.formatVnd(externalMarket.minPrice)} – ${this.formatVnd(externalMarket.maxPrice)}`
          : this.formatVnd((externalMarket.minPrice ?? externalMarket.maxPrice)!);
      parts.push(`Thị trường bên ngoài tham chiếu khoảng ${rangeText}.`);
    } else {
      parts.push('Tham chiếu nội bộ sàn & phân tích AI.');
    }

    parts.push(
      `Khoảng giá khuyến nghị: ${this.formatVnd(prices.suggestedMin)} – ${this.formatVnd(prices.suggestedMax)} (tối ưu ${this.formatVnd(prices.suggestedPrice)}).`,
    );

    return parts.join(' ');
  }

  private formatInternalStatsForPrompt(stats: InternalMarketStats, category?: string): string {
    if (stats.comparableCount > 0) {
      return `Thống kê nội bộ thực tế trên sàn Chợ Đồ Cũ TNU (PostgreSQL${category ? `, danh mục "${category}"` : ''}):
- Số tin cùng loại đã duyệt: ${stats.comparableCount} tin
- Giá thấp nhất (MIN): ${stats.minPrice ? this.formatVnd(stats.minPrice) : 'Không có'}
- Giá trung bình (AVG): ${stats.avgPrice ? this.formatVnd(stats.avgPrice) : 'Không có'}
- Giá cao nhất (MAX): ${stats.maxPrice ? this.formatVnd(stats.maxPrice) : 'Không có'}`;
    }
    return `Thống kê nội bộ thực tế trên sàn Chợ Đồ Cũ TNU (PostgreSQL${category ? `, danh mục "${category}"` : ''}): Hiện chưa có tin cùng loại đã duyệt để đối chiếu (0 tin).`;
  }

  async analyzeProduct(
    file?: Express.Multer.File,
    hint?: { title?: string; condition?: string; notes?: string; category?: string },
  ): Promise<any> {
    const activeMeta = await this.getActiveMeta();
    const categoryListText = activeMeta.categories.map((c) => `'${c}'`).join(', ');
    const universityListText = activeMeta.universities.join(', ');
    let internalStats = await this.getComparableStats(hint?.category, hint?.title);
    const internalStatsPrompt = this.formatInternalStatsForPrompt(internalStats, hint?.category);

    const promptText = `Hãy phân tích đồ cũ sinh viên Thái Nguyên dựa trên ảnh (nếu có) và thông tin gợi ý sau:
- Tiêu đề gốc/Gợi ý: ${hint?.title || 'Không có'}
- Danh mục gợi ý: ${hint?.category || 'Chưa chọn'}
- Tình trạng thực tế người bán chọn: ${hint?.condition || 'Không có'}
- Ghi chú thêm: ${hint?.notes || 'Không có'}

[NGUỒN 1 - NỘI BỘ SÀN CHỢ TNU]
${internalStatsPrompt}

[NGUỒN 2 - THỊ TRƯỜNG BÊN NGOÀI]
Dùng Google Search tra cứu mặt bằng giá bán mới và cũ hiện tại tại thị trường Việt Nam (Chợ Tốt, Shopee, Thế Giới Di Động, CellphoneS, FPT Shop, cửa hàng đồ cũ...) theo đúng tên/cấu hình sản phẩm và ảnh.
TUYỆT ĐỐI KHÔNG tự ý giảm giá vô lý chỉ vì là sàn sinh viên. Kết hợp khách quan cả NGUỒN 1 (nội bộ TNU nếu có) và NGUỒN 2 (thị trường bên ngoài) cùng tỷ lệ khấu hao thực tế theo tình trạng:
- Likenew 98–99%: còn khoảng 80–88% giá mới.
- Mới 90–95%: còn 70–80%.
- Đã qua sử dụng 80–85%: còn 55–68%.
- Cũ/trầy xước: còn 40–55%.
Nếu người bán không chọn tình trạng, hãy tự đánh giá khách quan dựa trên ảnh & ghi chú, KHÔNG mặc định 90% cho mọi món.

Đóng vai chuyên gia định giá và phân loại đồ cũ cho sinh viên tại cụm Đại học Thái Nguyên (${universityListText}).
Bạn PHẢI TRẢ VỀ DUY NHẤT MỘT KHỐI JSON HỢP LỆ (không kèm markdown code blocks hay text ngoài JSON) với cấu trúc sau:
{
  "suggestedTitle": "Tiêu đề sản phẩm thu hút, rõ ràng cho sinh viên",
  "category": "Phải khớp chính xác 1 trong các danh mục sau: ${categoryListText}",
  "condition": "Tình trạng sản phẩm",
  "suggestedPrice": 0,
  "suggestedMin": 0,
  "suggestedMax": 0,
  "priceRange": {
    "min": 0,
    "max": 0
  },
  "description": "Mô tả chi tiết sản phẩm thân thiện với sinh viên",
  "explanation": "Giải thích rõ ràng cách tổng hợp giá từ cả nội bộ Chợ TNU (nếu có) lẫn mặt bằng thị trường bên ngoài",
  "reason": "Tóm tắt ngắn lý do định giá và phân loại danh mục theo thị trường Thái Nguyên",
  "referenceNewPrice": 0,
  "depreciationNote": "Giải thích ngắn gọn tỷ lệ khấu hao so với giá mới",
  "externalMarket": {
    "minPrice": 0,
    "maxPrice": 0,
    "summary": "Tóm tắt ngắn 1-2 câu mặt bằng giá đồ cũ/mới tìm thấy trên các sàn/website tại Việt Nam"
  }
}`;

    const contents: any[] = [];
    if (file && file.buffer) {
      contents.push({
        inlineData: {
          data: file.buffer.toString('base64'),
          mimeType: file.mimetype || 'image/jpeg',
        },
      });
    }
    contents.push(promptText);

    const systemInstructionSearch =
      'Bạn là trợ lý AI chuyên gia định giá Hybrid cho sàn thương mại điện tử đồ cũ sinh viên Đại học Thái Nguyên. Hãy kết hợp thống kê nội bộ TNU và tra cứu Google Search để lấy giá thị trường thực tế tại Việt Nam. Chỉ trả về duy nhất một khối JSON hợp lệ.';
    const systemInstructionPlain =
      'Bạn là trợ lý AI chuyên gia định giá Hybrid cho sàn thương mại điện tử đồ cũ sinh viên Đại học Thái Nguyên. Hãy kết hợp thống kê nội bộ TNU và tri thức giá thị trường Việt Nam. Chỉ trả về duy nhất một khối JSON hợp lệ.';

    const modelResult = await this.callPricingModelWithFallback(
      contents,
      systemInstructionSearch,
      systemInstructionPlain,
      promptText,
    );

    const parsedData = this.parseJsonSafely(modelResult?.text) || {};
    const provider: AiPricingProvider = modelResult ? modelResult.provider : 'fallback';
    const model = modelResult?.model;
    const usedSearchGrounding = Boolean(modelResult?.usedSearchGrounding);

    const detectedCategory =
      typeof parsedData.category === 'string' && parsedData.category.trim()
        ? parsedData.category.trim()
        : hint?.category || 'Đồ phòng trọ';
    const detectedTitle =
      typeof parsedData.suggestedTitle === 'string' && parsedData.suggestedTitle.trim()
        ? parsedData.suggestedTitle.trim()
        : hint?.title || 'Sản phẩm thanh lý';

    // Nếu trước khi gọi AI chưa có danh mục hoặc chưa tìm thấy tin đối chiếu, thử truy vấn lại theo danh mục AI vừa nhận diện
    if (internalStats.comparableCount === 0 && detectedCategory && detectedCategory !== hint?.category) {
      internalStats = await this.getComparableStats(detectedCategory, detectedTitle);
    }

    const groundingSources = usedSearchGrounding
      ? this.extractGroundingSources(modelResult?.response, 3)
      : [];
    const externalMarket = this.buildExternalMarket(
      parsedData.externalMarket,
      groundingSources,
      usedSearchGrounding,
    );

    const detectedCondition =
      typeof parsedData.condition === 'string' && parsedData.condition.trim()
        ? parsedData.condition.trim()
        : hint?.condition || 'Đã qua sử dụng';

    const prices = this.normalizeSuggestedPrices(
      parsedData,
      internalStats,
      externalMarket,
      detectedCondition,
    );

    const explanation = this.buildHybridExplanation(
      parsedData.explanation ?? parsedData.reason,
      internalStats,
      externalMarket,
      prices,
    );

    const referenceNewPrice = this.toPositivePrice(parsedData.referenceNewPrice) ?? null;
    const depreciationNote =
      typeof parsedData.depreciationNote === 'string' && parsedData.depreciationNote.trim()
        ? parsedData.depreciationNote.trim()
        : 'Định giá tham khảo theo tình trạng và mặt bằng thị trường.';

    const marketSources = externalMarket?.sources || [];

    const aiMetadata = {
      suggestedMin: prices.suggestedMin,
      suggestedMax: prices.suggestedMax,
      suggestedPrice: prices.suggestedPrice,
      priceRange: { min: prices.suggestedMin, max: prices.suggestedMax },
      comparableCount: internalStats.comparableCount,
      minPrice: internalStats.minPrice,
      avgPrice: internalStats.avgPrice,
      maxPrice: internalStats.maxPrice,
      internalSamples: internalStats.internalSamples,
      explanation,
      reason: explanation,
      referenceNewPrice,
      depreciationNote,
      externalMarket,
      marketSources,
      provider,
      model,
    };

    return {
      suggestedTitle: detectedTitle,
      category: detectedCategory,
      condition: detectedCondition,
      description:
        typeof parsedData.description === 'string' && parsedData.description.trim()
          ? parsedData.description.trim()
          : 'Sản phẩm đồ cũ phù hợp cho sinh viên Đại học Thái Nguyên.',
      ...aiMetadata,
      aiMetadata,
    };
  }

  async suggestPrice(input: {
    title?: string;
    category?: string;
    condition?: string;
    notes?: string;
    description?: string;
    originalPrice?: number;
  }): Promise<any> {
    const internalStats = await this.getComparableStats(input.category, input.title);
    const internalStatsPrompt = this.formatInternalStatsForPrompt(internalStats, input.category);

    const promptText = `Hãy định giá Hybrid khách quan cho sản phẩm đồ cũ sinh viên tại Thái Nguyên với thông tin sau:
- Tên sản phẩm: ${input.title || 'Không rõ'}
- Danh mục: ${input.category || 'Chưa chọn'}
- Tình trạng: ${input.condition || 'Đã qua sử dụng'}
- Giá mua mới (nếu người bán cung cấp): ${input.originalPrice ? this.formatVnd(input.originalPrice) : 'Không có'}
- Mô tả / Ghi chú: ${input.description || input.notes || 'Không có'}

[NGUỒN 1 - NỘI BỘ SÀN CHỢ TNU]
${internalStatsPrompt}

[NGUỒN 2 - THỊ TRƯỜNG BÊN NGOÀI]
Dùng Google Search tra cứu mặt bằng giá đồ cũ/mới thực tế tại Việt Nam (Chợ Tốt, Shopee, cửa hàng đồ cũ, sàn thương mại điện tử...) cho sản phẩm tương đương.

Tổng hợp cả 2 nguồn trên và tỷ lệ khấu hao theo tình trạng để đề xuất khoảng giá hợp lý (suggestedMin, suggestedMax, suggestedPrice).
Trả về DUY NHẤT một khối JSON hợp lệ (không markdown):
{
  "suggestedMin": 0,
  "suggestedMax": 0,
  "suggestedPrice": 0,
  "explanation": "Giải thích rõ ràng dựa trên cả giá nội bộ Chợ TNU lẫn mặt bằng giá thị trường bên ngoài",
  "referenceNewPrice": 0,
  "depreciationNote": "Ghi chú ngắn gọn tỷ lệ khấu hao",
  "externalMarket": {
    "minPrice": 0,
    "maxPrice": 0,
    "summary": "Tóm tắt ngắn 1-2 câu mặt bằng giá thị trường bên ngoài tại Việt Nam"
  }
}`;

    const systemInstructionSearch =
      'Bạn là chuyên gia định giá Hybrid cho sàn đồ cũ sinh viên Đại học Thái Nguyên. Kết hợp dữ liệu nội bộ TNU và Google Search để tra cứu giá thị trường Việt Nam. Chỉ trả về JSON hợp lệ.';
    const systemInstructionPlain =
      'Bạn là chuyên gia định giá Hybrid cho sàn đồ cũ sinh viên Đại học Thái Nguyên. Kết hợp dữ liệu nội bộ TNU và tri thức giá thị trường Việt Nam. Chỉ trả về JSON hợp lệ.';

    const modelResult = await this.callPricingModelWithFallback(
      [promptText],
      systemInstructionSearch,
      systemInstructionPlain,
      promptText,
    );

    const parsedData = this.parseJsonSafely(modelResult?.text) || {};
    const provider: AiPricingProvider = modelResult ? modelResult.provider : 'fallback';
    const model = modelResult?.model;
    const usedSearchGrounding = Boolean(modelResult?.usedSearchGrounding);

    const groundingSources = usedSearchGrounding
      ? this.extractGroundingSources(modelResult?.response, 3)
      : [];
    const externalMarket = this.buildExternalMarket(
      parsedData.externalMarket,
      groundingSources,
      usedSearchGrounding,
    );

    const prices = this.normalizeSuggestedPrices(
      parsedData,
      internalStats,
      externalMarket,
      input.condition,
      input.originalPrice,
    );

    const explanation = this.buildHybridExplanation(
      parsedData.explanation ?? parsedData.reason,
      internalStats,
      externalMarket,
      prices,
    );

    const referenceNewPrice = this.toPositivePrice(parsedData.referenceNewPrice) ?? null;
    const depreciationNote =
      typeof parsedData.depreciationNote === 'string' && parsedData.depreciationNote.trim()
        ? parsedData.depreciationNote.trim()
        : undefined;

    const aiMetadata = {
      suggestedMin: prices.suggestedMin,
      suggestedMax: prices.suggestedMax,
      suggestedPrice: prices.suggestedPrice,
      priceRange: { min: prices.suggestedMin, max: prices.suggestedMax },
      comparableCount: internalStats.comparableCount,
      minPrice: internalStats.minPrice,
      avgPrice: internalStats.avgPrice,
      maxPrice: internalStats.maxPrice,
      internalSamples: internalStats.internalSamples,
      explanation,
      reason: explanation,
      referenceNewPrice,
      depreciationNote,
      externalMarket,
      marketSources: externalMarket?.sources || [],
      provider,
      model,
    };

    return {
      ...aiMetadata,
      aiMetadata,
    };
  }

  async verifyStudentCard(file: Express.Multer.File): Promise<any> {
    const modelName = this.configService.get<string>('GEMINI_MODEL') || this.defaultModel;
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');

    if (!apiKey) {
      throw new InternalServerErrorException('GEMINI_API_KEY chưa được cấu hình trong hệ thống');
    }

    const activeMeta = await this.getActiveMeta();
    const universityListText = activeMeta.universities.join(', ');

    const schema: Schema = {
      type: Type.OBJECT,
      properties: {
        isValidStudentCard: { type: Type.BOOLEAN, description: "True nếu đây là thẻ sinh viên/học sinh hợp lệ, rõ ràng; false nếu không phải hoặc ảnh mờ/không hợp lệ" },
        fullName: { type: Type.STRING, description: "Họ và tên sinh viên đọc được trên thẻ" },
        studentId: { type: Type.STRING, description: "Mã số sinh viên (MSSV) đọc được trên thẻ" },
        university: { type: Type.STRING, description: `Tên trường đại học, chuẩn hóa theo các trường thuộc Đại học Thái Nguyên: ${universityListText}, hoặc tên trường khác nếu ngoài TNU` },
        reason: { type: Type.STRING, description: "Lý do ngắn gọn bằng tiếng Việt giải thích kết quả xác thực thẻ" },
      },
      required: ["isValidStudentCard", "fullName", "studentId", "university", "reason"],
    };

    const contents: any[] = [];
    if (file && file.buffer) {
      contents.push({
        inlineData: {
          data: file.buffer.toString('base64'),
          mimeType: file.mimetype || 'image/jpeg',
        },
      });
    }

    contents.push(`Hãy kiểm tra và xác thực xem bức ảnh này có phải là thẻ sinh viên hợp lệ hay không. Đọc thông tin Họ tên, Mã sinh viên, Trường đại học (đặc biệt chú ý các trường thuộc Đại học Thái Nguyên: ${universityListText}). Trả về kết quả JSON chuẩn theo schema yêu cầu.`);

    try {
      const response = await this.withTimeout(
        this.ai.models.generateContent({
          model: modelName,
          contents: contents,
          config: {
            responseMimeType: 'application/json',
            responseSchema: schema,
            systemInstruction: "Bạn là chuyên gia xác thực thẻ sinh viên cho hệ thống sàn đồ cũ Đại học Thái Nguyên. Nhiệm vụ của bạn là kiểm tra xem ảnh gửi lên có phải thẻ sinh viên thật/hợp lệ không và trích xuất chính xác Họ tên, MSSV, Tên trường (chuẩn hóa mã trường TNU nếu thuộc ĐHTN).",
          },
        }),
        this.geminiTimeoutMs,
        'Gemini verifyStudentCard',
      );

      const text = response.text;
      if (!text) {
        throw new Error('Không nhận được phản hồi từ mô hình AI');
      }

      return JSON.parse(text);
    } catch (error: any) {
      throw new InternalServerErrorException(`Lỗi xác thực thẻ sinh viên AI Gemini: ${error.message}`);
    }
  }

  async moderateListing(
    title: string,
    description: string,
    category: string,
    price: number,
  ): Promise<{ isSafe: boolean; status: 'approved' | 'flagged'; reason: string | null }> {
    const bannedKeywords = [
      'thi hộ',
      'làm hộ đồ án',
      'làm đồ án hộ',
      'mua điểm',
      'vũ khí',
      'dao găm',
      'súng',
      'ma túy',
      'cần sa',
      'vape',
      'pod',
      'thuốc lá điện tử',
      'hàng giả',
      'hàng nhái',
      'cá độ',
      'cờ bạc',
      'tài xỉu',
      'lừa đảo',
      'khiêu dâm',
    ];

    const contentToCheck = `${title} ${description} ${category}`.toLowerCase();
    for (const kw of bannedKeywords) {
      if (contentToCheck.includes(kw.toLowerCase())) {
        return {
          isSafe: false,
          status: 'flagged',
          reason: 'Phát hiện từ khóa hàng cấm/vi phạm quy chế sàn sinh viên TNU',
        };
      }
    }

    const modelName = this.configService.get<string>('GEMINI_MODEL') || this.defaultModel;
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    const failSafeResult = {
      isSafe: false,
      status: 'flagged' as const,
      reason: 'Hệ thống AI tạm gián đoạn, chuyển Quản trị viên duyệt thủ công',
    };

    const schema: Schema = {
      type: Type.OBJECT,
      properties: {
        isSafe: {
          type: Type.BOOLEAN,
          description:
            'True nếu tin đăng hợp lệ, không vi phạm bất kỳ nhóm tiêu chí nào trong 4 nhóm quy chuẩn kiểm duyệt; false nếu vi phạm hoặc có dấu hiệu rủi ro rõ ràng cần gắn cờ chờ QTV xem xét',
        },
        reason: {
          type: Type.STRING,
          description:
            'Lý do ngắn gọn bằng tiếng Việt nêu rõ nhóm tiêu chí vi phạm nếu isSafe = false, hoặc chuỗi rỗng/null nếu an toàn',
        },
      },
      required: ['isSafe', 'reason'],
    };

    const systemInstruction = `Bạn là hệ thống AI kiểm duyệt tin đăng cho sàn Chợ Đồ Cũ TNU (dành cho sinh viên Đại học Thái Nguyên).
Hãy đánh giá khách quan từng tin đăng dựa trên ĐÚNG 4 NHÓM TIÊU CHÍ sau. Chỉ gắn cờ (isSafe = false) khi tin đăng vi phạm hoặc có dấu hiệu rủi ro rõ ràng ở ít nhất 1 trong 4 nhóm; không gắn cờ nhầm các tin bán đồ cũ sinh viên bình thường:

(1) Hàng cấm & vi phạm quy chế sinh viên: vũ khí, công cụ hỗ trợ, chất kích thích, ma túy, thuốc lá điện tử, vape/pod, dịch vụ thi hộ/làm đồ án hộ/mua bán điểm hoặc gian lận học tập, hàng giả/hàng nhái, nội dung khiêu dâm/cờ bạc.
(2) Lừa đảo, spam & hành vi độc hại: tin spam/lặp vô nghĩa, quảng cáo sai mục đích, kêu gọi chuyển khoản đặt cọc trước qua link lạ/kênh ngoài đáng ngờ, ngôn từ phản cảm/thô tục/công kích/xúc phạm.
(3) Giá niêm yết bất thường hoặc sai lệch nghiêm trọng: giá ảo câu view (ví dụ 1.000đ, 12.345đ cho laptop/xe đạp/điện thoại đắt tiền hoặc giá chênh lệch phi lý rõ rệt), hoặc nội dung mô tả sai lệch nghiêm trọng so với tiêu đề/danh mục sản phẩm.
(4) Lộ dữ liệu nhạy cảm trong bài đăng: công khai số CCCD/CMND (9–12 chữ số gắn ngữ cảnh giấy tờ tùy thân), số tài khoản ngân hàng, số thẻ ngân hàng/CVV/OTP hoặc thông tin định danh tài chính nhạy cảm trong tiêu đề/mô tả.

Nếu isSafe = false, trường reason phải viết ngắn gọn bằng tiếng Việt, nêu rõ thuộc nhóm nào (1–4) và chi tiết dấu hiệu vi phạm.`;

    const prompt = `Kiểm duyệt tin đăng đồ cũ trên sàn sinh viên Thái Nguyên theo 4 nhóm quy chuẩn:
- Tiêu đề: ${title}
- Danh mục: ${category}
- Giá niêm yết: ${Number(price).toLocaleString('vi-VN')} VNĐ
- Mô tả: ${description || '(Không có mô tả)'}

Trả về duy nhất kết quả JSON chuẩn dạng {"isSafe": true/false, "reason": "..."}.`;

    if (apiKey && apiKey.trim()) {
      try {
        const response = await this.withTimeout(
          this.ai.models.generateContent({
            model: modelName,
            contents: [prompt],
            config: {
              responseMimeType: 'application/json',
              responseSchema: schema,
              systemInstruction,
            },
          }),
          this.geminiTimeoutMs,
          'Gemini moderateListing',
        );

        const parsed = this.parseJsonSafely(response?.text);
        if (parsed && typeof parsed.isSafe === 'boolean') {
          return {
            isSafe: parsed.isSafe,
            status: parsed.isSafe ? 'approved' : 'flagged',
            reason: parsed.isSafe ? null : (parsed.reason || 'Vi phạm quy định cộng đồng sinh viên TNU'),
          };
        }
      } catch {
        // Fallback sang Groq bên dưới
      }
    }

    const groqRes = await this.callGroqFallback(systemInstruction, prompt);
    const groqParsed = this.parseJsonSafely(groqRes?.text);
    if (groqParsed && typeof groqParsed.isSafe === 'boolean') {
      return {
        isSafe: groqParsed.isSafe,
        status: groqParsed.isSafe ? 'approved' : 'flagged',
        reason: groqParsed.isSafe ? null : (groqParsed.reason || 'Vi phạm quy định cộng đồng sinh viên TNU'),
      };
    }

    return failSafeResult;
  }

  // ==================== AI CHATBOT (FUNCTION CALLING + HISTORY) ====================

  private formatProductForChat(product: Product) {
    return {
      id: product.id,
      title: product.title,
      price: Number(product.price) || 0,
      category: product.category,
      condition: product.condition,
      location: product.location,
      campus: product.campus,
      sellerName: product.sellerName,
      isSellerVerified: Boolean((product as any).user?.isVerified),
      description: product.description,
      images: Array.isArray(product.images) ? product.images : [],
      status: product.status,
      buyerId: product.buyerId ?? null,
      aiMetadata: product.aiMetadata ?? null,
      createdAt: product.createdAt,
      userId: product.userId ?? undefined,
    };
  }

  private async searchProductsForChat(params: {
    query?: string;
    category?: string;
    campus?: string;
    location?: string;
    maxPrice?: number;
    minPrice?: number;
    limit?: number;
  }): Promise<Product[]> {
    const limit = Math.min(Math.max(Number(params.limit) || 5, 1), 8);
    const qb = this.productRepository
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.user', 'user')
      .where('product.moderationStatus = :modStatus', { modStatus: 'approved' })
      .andWhere('product.status != :soldStatus', { soldStatus: 'Đã bán' })
      .andWhere('(user.id IS NULL OR user.isBanned = false)');

    if (params.category?.trim()) {
      qb.andWhere('LOWER(product.category) LIKE LOWER(:cat)', {
        cat: `%${params.category.trim()}%`,
      });
    }

    if (params.campus?.trim()) {
      qb.andWhere('LOWER(product.campus) LIKE LOWER(:campus)', {
        campus: `%${params.campus.trim()}%`,
      });
    }

    if (params.location?.trim()) {
      qb.andWhere('LOWER(product.location) LIKE LOWER(:location)', {
        location: `%${params.location.trim()}%`,
      });
    }

    const minPrice = this.toPositivePrice(params.minPrice);
    if (minPrice !== undefined) {
      qb.andWhere('CAST(product.price AS DOUBLE PRECISION) >= :minPrice', { minPrice });
    }

    const maxPrice = this.toPositivePrice(params.maxPrice);
    if (maxPrice !== undefined) {
      qb.andWhere('CAST(product.price AS DOUBLE PRECISION) <= :maxPrice', { maxPrice });
    }

    const keywords = this.extractTitleKeywords(params.query);
    if (keywords.length > 0) {
      const conds = keywords.map(
        (_, idx) => `(LOWER(product.title) LIKE :ckw${idx} OR LOWER(product.description) LIKE :ckw${idx})`,
      );
      const kwParams: Record<string, string> = {};
      keywords.forEach((kw, idx) => {
        kwParams[`ckw${idx}`] = `%${kw}%`;
      });
      qb.andWhere(`(${conds.join(' OR ')})`, kwParams);
    }

    qb.orderBy('product.createdAt', 'DESC').take(limit);
    return await qb.getMany();
  }

  private extractHeuristicSearchParams(
    message: string,
    meta?: { categories: string[]; universities: string[]; areas: string[] },
  ): {
    query?: string;
    category?: string;
    campus?: string;
    location?: string;
    maxPrice?: number;
  } {
    const lower = message.toLowerCase();
    const params: {
      query?: string;
      category?: string;
      campus?: string;
      location?: string;
      maxPrice?: number;
    } = {};

    const campusChecks: [string[], string][] = [
      [['ictu', 'công nghệ thông tin', 'cntt'], 'ICTU'],
      [['tueba', 'kinh tế', 'qtkd'], 'TUEBA'],
      [['tnue', 'tuee', 'sư phạm'], 'TNUE'],
      [['tnus', 'khoa học'], 'TNUS'],
      [['tump', 'y dược'], 'TUMP'],
      [['tuaf', 'nông lâm'], 'TUAF'],
      [['tnut', 'kỹ thuật công nghiệp'], 'TNUT'],
    ];
    for (const [terms, code] of campusChecks) {
      if (terms.some((t) => lower.includes(t))) {
        params.campus = code;
        break;
      }
    }
    if (!params.campus && meta?.universities?.length) {
      for (const uni of meta.universities) {
        const uniLower = uni.toLowerCase();
        const codePart = uni.split('-').pop()?.trim().toLowerCase();
        if (lower.includes(uniLower) || (codePart && codePart.length >= 2 && lower.includes(codePart))) {
          params.campus = uni;
          break;
        }
      }
    }

    const areaChecks = (meta?.areas?.length ? meta.areas : DEFAULT_AREAS).map((a) => a.toLowerCase());
    for (const area of areaChecks) {
      if (lower.includes(area)) {
        params.location = area;
        break;
      }
    }

    if (meta?.categories?.length) {
      for (const cat of meta.categories) {
        if (lower.includes(cat.toLowerCase())) {
          params.category = cat;
          break;
        }
      }
    }

    if (!params.category) {
      const catChecks: [string[], string][] = [
        [['giáo trình', 'sách', 'tài liệu', 'đề cương'], 'Giáo trình/Sách'],
        [['phòng trọ', 'quạt', 'nồi cơm', 'bếp', 'ấm siêu tốc', 'tủ lạnh', 'tủ vải', 'giá phơi'], 'Đồ phòng trọ'],
        [['bàn', 'ghế', 'kệ sách', 'tủ'], 'Bàn ghế'],
        [['xe đạp'], 'Xe đạp'],
        [['laptop', 'máy tính', 'tai nghe', 'chuột', 'bàn phím', 'điện thoại', 'màn hình', 'điện tử', 'casio', 'loa'], 'Đồ điện tử'],
        [['áo', 'quần', 'giày', 'balo', 'túi', 'thời trang', 'mũ'], 'Thời trang'],
      ];
      for (const [terms, cat] of catChecks) {
        if (terms.some((t) => lower.includes(t))) {
          params.category = cat;
          break;
        }
      }
    }

    const priceMatch = lower.match(/(?:dưới|tối đa|<=|không quá|tầm|khoảng)\s*(\d+(?:[.,]\d+)?)\s*(k|nghìn|ngàn|tr|triệu)?/i);
    if (priceMatch) {
      const val = parseFloat(priceMatch[1].replace(',', '.'));
      const unit = (priceMatch[2] || '').toLowerCase();
      if (Number.isFinite(val) && val > 0) {
        if (unit === 'tr' || unit === 'triệu') {
          params.maxPrice = Math.round(val * 1_000_000);
        } else if (unit === 'k' || unit === 'nghìn' || unit === 'ngàn' || val < 1000) {
          params.maxPrice = Math.round(val * 1_000);
        } else {
          params.maxPrice = Math.round(val);
        }
      }
    }

    const kws = this.extractTitleKeywords(message).filter(
      (k) =>
        !/^\d+[a-z]*$/i.test(k) &&
        ![
          'tìm', 'kiếm', 'gợi', 'mình', 'giúp', 'không', 'dưới', 'trên', 'gần', 'khu', 'vực', 'trường',
          'quyết', 'thắng', 'tân', 'thịnh', 'quang', 'trung', 'đán', 'z115',
          'ictu', 'tueba', 'tnue', 'tuee', 'tnus', 'tump', 'tuaf', 'tnut',
          'phòng', 'trọ', 'giáo', 'trình', 'sách', 'thời', 'trang', 'điện', 'tử',
          'nghìn', 'ngàn', 'triệu', 'tối', 'khoảng', 'tầm', 'nào', 'nhé', 'nha', 'với', 'hoặc',
        ].includes(k),
    );
    if (kws.length > 0 && !params.category) {
      params.query = kws.join(' ');
    }

    return params;
  }

  private async hydrateRecommendedProducts(
    messages: AiChatMessage[],
  ): Promise<Map<string, ReturnType<AiService['formatProductForChat']>>> {
    const allIds = new Set<string>();
    for (const msg of messages) {
      if (Array.isArray(msg.recommendedProductIds)) {
        for (const id of msg.recommendedProductIds) {
          if (typeof id === 'string' && id.trim()) {
            allIds.add(id.trim());
          }
        }
      }
    }
    const productMap = new Map<string, ReturnType<AiService['formatProductForChat']>>();
    if (allIds.size === 0) return productMap;

    try {
      const found = await this.productRepository.find({
        where: { id: In(Array.from(allIds)), moderationStatus: 'approved' },
        relations: ['user'],
      });
      for (const p of found) {
        if (p.user?.isBanned === true) continue;
        productMap.set(p.id, this.formatProductForChat(p));
      }
    } catch {
      // Bỏ qua nếu không thể hydrate sản phẩm cũ
    }
    return productMap;
  }

  async getChatHistory(userId: string | null, sessionId?: string) {
    if (!userId && !sessionId) {
      return { sessionId: null, messages: [] };
    }

    const rows = await this.chatMessageRepository.find({
      where: userId ? { userId } : { sessionId, userId: IsNull() },
      order: { createdAt: 'ASC' },
      take: 60,
    });

    const productMap = await this.hydrateRecommendedProducts(rows);

    return {
      sessionId: sessionId || rows[rows.length - 1]?.sessionId || null,
      messages: rows.map((row) => ({
        id: row.id,
        role: row.role,
        content: row.content,
        provider: row.metadata?.provider ?? undefined,
        products: Array.isArray(row.recommendedProductIds)
          ? row.recommendedProductIds
              .map((id) => productMap.get(id))
              .filter((p): p is ReturnType<AiService['formatProductForChat']> => Boolean(p))
          : [],
        recommendedProductIds: row.recommendedProductIds ?? null,
        metadata: row.metadata ?? null,
        createdAt: row.createdAt,
      })),
    };
  }

  async clearChatHistory(userId: string | null, sessionId?: string) {
    if (userId) {
      await this.chatMessageRepository.delete({ userId });
    } else if (sessionId) {
      await this.chatMessageRepository.delete({ sessionId, userId: IsNull() });
    }
    return { cleared: true };
  }

  async chat(input: { message: string; userId?: string | null; sessionId?: string }) {
    const userId = input.userId || null;
    const sessionId =
      input.sessionId && input.sessionId.trim().length > 0
        ? input.sessionId.trim().slice(0, 128)
        : userId
          ? `user_${userId}`
          : randomUUID();

    const historyRows = await this.chatMessageRepository.find({
      where: userId ? { userId } : { sessionId, userId: IsNull() },
      order: { createdAt: 'DESC' },
      take: 8,
    });
    const recentHistory = historyRows.reverse();

    const userEntity = this.chatMessageRepository.create({
      userId,
      sessionId,
      role: 'user',
      content: input.message,
      recommendedProductIds: null,
      metadata: null,
    });
    await this.chatMessageRepository.save(userEntity);

    const activeMeta = await this.getActiveMeta();
    const categoriesText = activeMeta.categories.join(', ');
    const universitiesText = activeMeta.universities.join(', ');
    const areasText = activeMeta.areas.join(', ');

    const systemInstruction = `Bạn là Trợ lý AI của sàn Chợ Đồ Cũ TNU (dành cho sinh viên cụm Đại học Thái Nguyên: ${universitiesText} và các khu vực trọ ${areasText}).
Nhiệm vụ của bạn:
- Hỗ trợ sinh viên tìm kiếm đồ cũ thật đang có trên sàn thông qua công cụ search_products (chỉ giới thiệu sản phẩm có thật từ kết quả tra cứu, TUYỆT ĐỐI không bịa tên/giá/liên hệ sản phẩm).
- Tư vấn mẹo kiểm tra đồ cũ, thương lượng giá và hẹn gặp giao dịch an toàn tại nơi công cộng (cổng trường, KTX, quán nước đông người, không chuyển khoản trước khi nhận hàng).
- Trả lời ngắn gọn, thân thiện, 100% tiếng Việt, dùng đơn vị VNĐ.`;

    let replyText = '';
    let provider: AiPricingProvider = 'fallback';
    let usedModel = 'heuristic';
    let matchedProducts: Product[] = [];

    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    const modelName = this.configService.get<string>('GEMINI_MODEL') || this.defaultModel;

    // 1. Try Gemini with Function Calling
    if (apiKey && apiKey.trim()) {
      try {
        const searchProductsTool = {
          name: 'search_products',
          description:
            'Tìm kiếm sản phẩm đồ cũ thật đang đăng bán trên sàn Chợ Đồ Cũ TNU theo từ khóa, danh mục, trường ĐH, khu vực trọ hoặc khoảng giá VNĐ.',
          parameters: {
            type: Type.OBJECT,
            properties: {
              query: { type: Type.STRING, description: 'Từ khóa tên sản phẩm (ví dụ: quạt, giáo trình java, bàn học, xe đạp)' },
              category: {
                type: Type.STRING,
                description: `Một trong các danh mục: ${categoriesText}`,
              },
              campus: { type: Type.STRING, description: `Trường/mã trường TNU: ${universitiesText}` },
              location: { type: Type.STRING, description: `Khu vực trọ: ${areasText}` },
              maxPrice: { type: Type.NUMBER, description: 'Giá tối đa (VNĐ)' },
              minPrice: { type: Type.NUMBER, description: 'Giá tối thiểu (VNĐ)' },
              limit: { type: Type.NUMBER, description: 'Số lượng kết quả tối đa (1-6)' },
            },
          },
        };

        const contents: any[] = [
          ...recentHistory
            .filter((m) => m.role === 'user' || m.role === 'assistant')
            .map((m) => ({
              role: m.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: m.content }],
            })),
          { role: 'user', parts: [{ text: input.message }] },
        ];

        const firstRes: any = await this.withTimeout(
          this.ai.models.generateContent({
            model: modelName,
            contents,
            config: {
              systemInstruction,
              tools: [{ functionDeclarations: [searchProductsTool] }],
            },
          }),
          this.geminiTimeoutMs,
          'Gemini chat (first)',
        );

        const functionCalls = firstRes?.functionCalls;
        if (Array.isArray(functionCalls) && functionCalls.length > 0) {
          const call = functionCalls[0];
          const args = (call?.args && typeof call.args === 'object' ? call.args : {}) as Record<string, any>;
          matchedProducts = await this.searchProductsForChat({
            query: typeof args.query === 'string' ? args.query : undefined,
            category: typeof args.category === 'string' ? args.category : undefined,
            campus: typeof args.campus === 'string' ? args.campus : undefined,
            location: typeof args.location === 'string' ? args.location : undefined,
            maxPrice: args.maxPrice !== undefined ? Number(args.maxPrice) : undefined,
            minPrice: args.minPrice !== undefined ? Number(args.minPrice) : undefined,
            limit: args.limit !== undefined ? Number(args.limit) : 5,
          });

          const toolSummary = matchedProducts.map((p) => ({
            id: p.id,
            title: p.title,
            price: Number(p.price) || 0,
            category: p.category,
            condition: p.condition,
            campus: p.campus,
            location: p.location,
            status: p.status,
          }));

          const followUpContents = [
            ...contents,
            {
              role: 'model',
              parts: [{ functionCall: { name: call.name, args } }],
            },
            {
              role: 'user',
              parts: [
                {
                  functionResponse: {
                    name: call.name,
                    response: { count: toolSummary.length, products: toolSummary },
                  },
                },
              ],
            },
          ];

          const secondRes: any = await this.withTimeout(
            this.ai.models.generateContent({
              model: modelName,
              contents: followUpContents,
              config: { systemInstruction },
            }),
            this.geminiTimeoutMs,
            'Gemini chat (follow-up)',
          );

          if (secondRes?.text && secondRes.text.trim()) {
            replyText = secondRes.text.trim();
            provider = 'gemini';
            usedModel = modelName;
          }
        } else if (firstRes?.text && firstRes.text.trim()) {
          replyText = firstRes.text.trim();
          provider = 'gemini';
          usedModel = modelName;
        }
      } catch (err) {
        // Fallback sang Groq bên dưới
        console.warn('[AiService.chat] Gemini failed, falling back:', (err as any)?.message || err);
      }
    }

    // 2. Fallback to Groq (with heuristic DB search context)
    if (!replyText) {
      const heuristicParams = this.extractHeuristicSearchParams(input.message, activeMeta);
      const wantsSearch =
        Boolean(
          heuristicParams.category ||
            heuristicParams.campus ||
            heuristicParams.location ||
            heuristicParams.maxPrice ||
            heuristicParams.query,
        ) &&
        !/(mẹo|lưu ý|an toàn|kiểm tra|cách test|lừa đảo|chào|hello|hi\b)/i.test(input.message);

      if (matchedProducts.length === 0 && wantsSearch) {
        matchedProducts = await this.searchProductsForChat({ ...heuristicParams, limit: 5 });
      }

      const historyText = recentHistory
        .map((m) => `${m.role === 'user' ? 'Người dùng' : 'Trợ lý'}: ${m.content}`)
        .join('\n');

      const productContext =
        matchedProducts.length > 0
          ? `\n\nDanh sách sản phẩm thật tìm thấy trên sàn:\n${matchedProducts
              .map(
                (p, i) =>
                  `${i + 1}. ${p.title} | Giá: ${this.formatVnd(Number(p.price) || 0)} | Tình trạng: ${p.condition} | Trường: ${p.campus} | Khu vực: ${p.location}`,
              )
              .join('\n')}`
          : '\n\n(Không có sản phẩm khớp trong lần tra cứu tự động hoặc người dùng chỉ đang hỏi tư vấn.)';

      const groqPrompt = `${historyText ? `Lịch sử gần đây:\n${historyText}\n\n` : ''}Câu hỏi hiện tại: ${input.message}${productContext}`;
      const groqRes = await this.callGroqFallback(systemInstruction, groqPrompt);
      if (groqRes) {
        replyText = groqRes.text.trim();
        provider = 'groq';
        usedModel = groqRes.model;
      }
    }

    // 3. Final DB-backed fallback if both Gemini & Groq are unavailable
    if (!replyText) {
      if (matchedProducts.length > 0) {
        replyText = `Mình tìm thấy ${matchedProducts.length} sản phẩm phù hợp trên Chợ Đồ Cũ TNU (hiển thị ngay bên dưới). Bạn bấm trực tiếp vào từng thẻ để xem chi tiết, ảnh thật và nhắn tin với người bán nhé!`;
      } else {
        replyText =
          'Hiện tại mình chưa thể kết nối với mô hình AI để trả lời chi tiết. Bạn có thể dùng thanh tìm kiếm và bộ lọc danh mục/trường ĐH ở phía trên để xem các tin đăng mới nhất tại ĐH Thái Nguyên, hoặc thử hỏi lại sau ít phút nhé!';
      }
      provider = 'fallback';
      usedModel = 'db-heuristic';
    }

    const recommendedProductIds = matchedProducts.map((p) => p.id);
    const formattedProducts = matchedProducts.map((p) => this.formatProductForChat(p));

    const assistantEntity = this.chatMessageRepository.create({
      userId,
      sessionId,
      role: 'assistant',
      content: replyText,
      recommendedProductIds: recommendedProductIds.length > 0 ? recommendedProductIds : null,
      metadata: { provider, model: usedModel },
    });
    const savedAssistant = await this.chatMessageRepository.save(assistantEntity);

    return {
      id: savedAssistant.id,
      sessionId,
      reply: replyText,
      provider,
      products: formattedProducts,
      recommendedProductIds: savedAssistant.recommendedProductIds,
      metadata: savedAssistant.metadata,
      createdAt: savedAssistant.createdAt,
    };
  }
}
