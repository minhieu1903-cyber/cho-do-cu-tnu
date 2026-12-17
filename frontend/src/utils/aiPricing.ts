import type { AiPricingMetadata, AiProvider } from '../types';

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

export function normalizeAiPricingMetadata(raw: any): AiPricingMetadata | null {
  if (!raw || typeof raw !== 'object') return null;

  const pricing = raw.pricing && typeof raw.pricing === 'object' ? raw.pricing : {};
  const stats =
    (raw.dbStats && typeof raw.dbStats === 'object' && raw.dbStats) ||
    (raw.marketStats && typeof raw.marketStats === 'object' && raw.marketStats) ||
    (raw.comparableStats && typeof raw.comparableStats === 'object' && raw.comparableStats) ||
    (raw.stats && typeof raw.stats === 'object' && raw.stats) ||
    {};

  const suggestedMin = toPositiveNumber(
    raw.suggestedMin ?? pricing.suggestedMin ?? raw.priceRange?.min ?? pricing.priceRange?.min,
  );
  const suggestedMax = toPositiveNumber(
    raw.suggestedMax ?? pricing.suggestedMax ?? raw.priceRange?.max ?? pricing.priceRange?.max,
  );

  let suggestedPrice = toPositiveNumber(raw.suggestedPrice ?? pricing.suggestedPrice);
  if (!suggestedPrice && suggestedMin && suggestedMax) {
    suggestedPrice = Math.round((suggestedMin + suggestedMax) / 2);
  } else if (!suggestedPrice) {
    suggestedPrice = suggestedMin ?? suggestedMax;
  }

  const minPrice = toPositiveNumber(raw.minPrice ?? stats.min ?? stats.minPrice ?? pricing.minPrice) ?? null;
  const avgPrice = toPositiveNumber(raw.avgPrice ?? stats.avg ?? stats.avgPrice ?? pricing.avgPrice) ?? null;
  const maxPrice = toPositiveNumber(raw.maxPrice ?? stats.max ?? stats.maxPrice ?? pricing.maxPrice) ?? null;
  const comparableCount = toNonNegativeInt(
    raw.comparableCount ?? stats.comparableCount ?? stats.count ?? pricing.comparableCount,
  );

  const reasonCandidate =
    raw.explanation ??
    raw.reason ??
    raw.reasoning ??
    pricing.explanation ??
    pricing.reason ??
    pricing.reasoning;
  const reason = typeof reasonCandidate === 'string' && reasonCandidate.trim() ? reasonCandidate.trim() : undefined;

  const referenceNewPrice = toPositiveNumber(raw.referenceNewPrice) ?? null;
  const depreciationNote =
    typeof raw.depreciationNote === 'string' && raw.depreciationNote.trim()
      ? raw.depreciationNote.trim()
      : undefined;
  const marketSources = Array.isArray(raw.marketSources)
    ? raw.marketSources.filter((s: any) => s && typeof s.url === 'string')
    : [];

  const hasRawProvider =
    raw.provider !== undefined ||
    raw.aiProvider !== undefined ||
    raw.tier !== undefined ||
    raw.usedFallback !== undefined ||
    pricing.provider !== undefined;
  const provider = hasRawProvider
    ? normalizeAiProvider(
        raw.provider ?? raw.aiProvider ?? raw.tier ?? pricing.provider ?? (raw.usedFallback ? 'fallback' : 'gemini'),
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
      reason ||
      referenceNewPrice ||
      depreciationNote,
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
    reason,
    referenceNewPrice,
    depreciationNote,
    marketSources,
    provider,
    model: typeof raw.model === 'string' ? raw.model : undefined,
  };
}
