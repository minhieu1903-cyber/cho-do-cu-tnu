import type {
  AiPricingMetadata,
  AiProvider,
  ExternalMarketMetadata,
  ExternalMarketSource,
  InternalMarketSample,
} from '../types';

function toPositiveNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : undefined;
}

function toNonNegativeInt(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? Math.floor(num) : undefined;
}

export function normalizeAiProvider(raw?: unknown): AiProvider {
  const str = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (str.includes('groq')) return 'groq';
  if (str.includes('fallback') || str.includes('rule') || str.includes('heuristic') || str.includes('db')) {
    return 'fallback';
  }
  return 'gemini';
}

export function getAiProviderBadge(provider?: unknown): {
  key: AiProvider;
  label: string;
  className: string;
  dotClass: string;
} {
  const key = normalizeAiProvider(provider);
  switch (key) {
    case 'groq':
      return {
        key,
        label: 'Groq',
        className: 'bg-amber-50 text-amber-800 border-amber-200',
        dotClass: 'bg-amber-500',
      };
    case 'fallback':
      return {
        key,
        label: 'Fallback',
        className: 'bg-slate-100 text-slate-700 border-slate-300',
        dotClass: 'bg-slate-500',
      };
    case 'gemini':
    default:
      return {
        key: 'gemini',
        label: 'Gemini',
        className: 'bg-sky-50 text-sky-700 border-sky-200',
        dotClass: 'bg-sky-500',
      };
  }
}

export function formatVnd(value: number): string {
  return `${Math.round(value).toLocaleString('vi-VN')}đ`;
}

export function buildQuickMarketSearchUrls(keyword?: string | null): {
  googleUrl: string;
  chototUrl: string;
} {
  const clean = typeof keyword === 'string' && keyword.trim() ? keyword.trim() : 'đồ cũ sinh viên';
  const encoded = encodeURIComponent(clean);
  return {
    googleUrl: `https://www.google.com/search?q=${encoded}`,
    chototUrl: `https://www.chotot.com/mua-ban?q=${encoded}`,
  };
}

function normalizeInternalSamples(rawSamples: unknown, max = 3): InternalMarketSample[] {
  if (!Array.isArray(rawSamples)) return [];
  const seen = new Set<string>();
  const result: InternalMarketSample[] = [];
  for (const item of rawSamples) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id.trim() : String(obj.id ?? '').trim();
    const title = typeof obj.title === 'string' ? obj.title.trim() : '';
    const price = toPositiveNumber(obj.price);
    if (!id || !title || !price || seen.has(id)) continue;
    seen.add(id);
    const status = typeof obj.status === 'string' && obj.status.trim() ? obj.status.trim() : 'Đang bán';
    const condition =
      typeof obj.condition === 'string' && obj.condition.trim() ? obj.condition.trim() : 'Đã qua sử dụng';
    const rawImage =
      typeof obj.image === 'string' && obj.image.trim()
        ? obj.image.trim()
        : Array.isArray(obj.images) && typeof obj.images[0] === 'string' && obj.images[0].trim()
          ? obj.images[0].trim()
          : null;
    result.push({ id, title, price, status, condition, image: rawImage });
    if (result.length >= max) break;
  }
  return result;
}

function normalizeSources(rawSources: unknown, max = 3): ExternalMarketSource[] {
  if (!Array.isArray(rawSources)) return [];
  const seen = new Set<string>();
  const result: ExternalMarketSource[] = [];
  for (const item of rawSources) {
    if (!item || typeof item !== 'object') continue;
    const rawUrl = (item as any).url ?? (item as any).uri;
    if (typeof rawUrl !== 'string') continue;
    const url = rawUrl.trim();
    if (!/^https?:\/\//i.test(url) || seen.has(url)) continue;
    seen.add(url);
    const rawTitle = (item as any).title;
    const title = typeof rawTitle === 'string' && rawTitle.trim() ? rawTitle.trim() : url;
    result.push({ title, url });
    if (result.length >= max) break;
  }
  return result;
}

function normalizeExternalMarket(
  rawExternal: unknown,
  fallbackSources: ExternalMarketSource[],
): ExternalMarketMetadata | null {
  if (rawExternal && typeof rawExternal === 'object') {
    const obj = rawExternal as Record<string, unknown>;
    let minPrice = toPositiveNumber(obj.minPrice ?? obj.min);
    let maxPrice = toPositiveNumber(obj.maxPrice ?? obj.max);
    if (minPrice && maxPrice && minPrice > maxPrice) {
      [minPrice, maxPrice] = [maxPrice, minPrice];
    }
    const summary = typeof obj.summary === 'string' && obj.summary.trim() ? obj.summary.trim() : '';
    const sources = normalizeSources(obj.sources, 3);
    if (minPrice || maxPrice || summary || sources.length > 0) {
      return {
        ...(minPrice !== undefined ? { minPrice } : {}),
        ...(maxPrice !== undefined ? { maxPrice } : {}),
        summary,
        sources,
      };
    }
  }
  if (fallbackSources.length > 0) {
    return {
      summary: 'Nguồn tham khảo mặt bằng giá trực tuyến.',
      sources: fallbackSources.slice(0, 3),
    };
  }
  return null;
}

export function normalizeAiPricingMetadata(raw: any): AiPricingMetadata | null {
  if (!raw || typeof raw !== 'object') return null;

  const meta = raw.aiMetadata && typeof raw.aiMetadata === 'object' ? raw.aiMetadata : {};
  const pricing = raw.pricing && typeof raw.pricing === 'object' ? raw.pricing : {};
  const stats =
    (raw.dbStats && typeof raw.dbStats === 'object' && raw.dbStats) ||
    (raw.marketStats && typeof raw.marketStats === 'object' && raw.marketStats) ||
    (raw.comparableStats && typeof raw.comparableStats === 'object' && raw.comparableStats) ||
    (raw.stats && typeof raw.stats === 'object' && raw.stats) ||
    {};

  const suggestedMin = toPositiveNumber(
    raw.suggestedMin ?? meta.suggestedMin ?? pricing.suggestedMin ?? raw.priceRange?.min ?? meta.priceRange?.min ?? pricing.priceRange?.min,
  );
  const suggestedMax = toPositiveNumber(
    raw.suggestedMax ?? meta.suggestedMax ?? pricing.suggestedMax ?? raw.priceRange?.max ?? meta.priceRange?.max ?? pricing.priceRange?.max,
  );

  let suggestedPrice = toPositiveNumber(raw.suggestedPrice ?? meta.suggestedPrice ?? pricing.suggestedPrice);
  if (!suggestedPrice && suggestedMin && suggestedMax) {
    suggestedPrice = Math.round((suggestedMin + suggestedMax) / 2);
  } else if (!suggestedPrice) {
    suggestedPrice = suggestedMin ?? suggestedMax;
  }

  const minPrice = toPositiveNumber(raw.minPrice ?? meta.minPrice ?? stats.min ?? stats.minPrice ?? pricing.minPrice) ?? null;
  const avgPrice = toPositiveNumber(raw.avgPrice ?? meta.avgPrice ?? stats.avg ?? stats.avgPrice ?? pricing.avgPrice) ?? null;
  const maxPrice = toPositiveNumber(raw.maxPrice ?? meta.maxPrice ?? stats.max ?? stats.maxPrice ?? pricing.maxPrice) ?? null;
  const comparableCount = toNonNegativeInt(
    raw.comparableCount ?? meta.comparableCount ?? stats.comparableCount ?? stats.count ?? pricing.comparableCount,
  );
  const internalSamples = normalizeInternalSamples(
    raw.internalSamples ?? meta.internalSamples ?? stats.internalSamples ?? pricing.internalSamples,
    3,
  );

  const reasonCandidate =
    raw.explanation ??
    meta.explanation ??
    raw.reason ??
    meta.reason ??
    raw.reasoning ??
    pricing.explanation ??
    pricing.reason ??
    pricing.reasoning;
  const reason = typeof reasonCandidate === 'string' && reasonCandidate.trim() ? reasonCandidate.trim() : undefined;

  const referenceNewPrice = toPositiveNumber(raw.referenceNewPrice ?? meta.referenceNewPrice) ?? null;
  const depreciationNoteRaw = raw.depreciationNote ?? meta.depreciationNote;
  const depreciationNote =
    typeof depreciationNoteRaw === 'string' && depreciationNoteRaw.trim()
      ? depreciationNoteRaw.trim()
      : undefined;
  const marketSources = normalizeSources(raw.marketSources ?? meta.marketSources, 3);
  const rawExternal =
    raw.externalMarket !== undefined
      ? raw.externalMarket
      : meta.externalMarket !== undefined
        ? meta.externalMarket
        : pricing.externalMarket;
  const externalMarket = normalizeExternalMarket(rawExternal, marketSources);

  const hasRawProvider =
    raw.provider !== undefined ||
    meta.provider !== undefined ||
    raw.aiProvider !== undefined ||
    raw.tier !== undefined ||
    raw.usedFallback !== undefined ||
    pricing.provider !== undefined;
  const provider = hasRawProvider
    ? normalizeAiProvider(
        raw.provider ?? meta.provider ?? raw.aiProvider ?? raw.tier ?? pricing.provider ?? (raw.usedFallback ? 'fallback' : 'gemini'),
      )
    : undefined;

  const hasUsefulData = Boolean(
    suggestedMin ||
      suggestedMax ||
      suggestedPrice ||
      comparableCount !== undefined ||
      minPrice ||
      avgPrice ||
      maxPrice ||
      internalSamples.length > 0 ||
      reason ||
      referenceNewPrice ||
      depreciationNote ||
      externalMarket,
  );

  if (!hasUsefulData) return null;

  return {
    suggestedMin,
    suggestedMax,
    suggestedPrice,
    priceRange: suggestedMin && suggestedMax ? { min: suggestedMin, max: suggestedMax } : undefined,
    comparableCount,
    minPrice,
    avgPrice,
    maxPrice,
    internalSamples,
    explanation: reason,
    reason,
    referenceNewPrice,
    depreciationNote,
    externalMarket,
    marketSources: externalMarket?.sources ?? marketSources,
    provider,
    model: typeof (raw.model ?? meta.model) === 'string' ? (raw.model ?? meta.model) : undefined,
  };
}
