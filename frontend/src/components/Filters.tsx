import React, { useState, useEffect } from 'react';
import type { CampusItem, CategoryItem, FilterState, ProductStatus } from '../types';
import {
  Filter,
  GraduationCap,
  CheckCircle,
  MapPin,
  Tag,
  SlidersHorizontal,
  X,
  CircleDot,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  DEFAULT_META_CAMPUSES,
  DEFAULT_META_CATEGORIES,
  FILTER_AREAS,
  PRODUCT_CONDITION_OPTIONS,
  PRODUCT_STATUS_OPTIONS,
  extractCampusFilterValue,
} from '../constants/tnu';

interface FiltersProps {
  filters: FilterState;
  onFilterChange: (newFilters: Partial<FilterState>) => void;
  onResetFilters?: () => void;
  categories?: CategoryItem[];
  campuses?: CampusItem[];
}

const PRICE_PRESETS = [
  { label: 'Dưới 200k', minPrice: '', maxPrice: '200000' },
  { label: '200k – 1 triệu', minPrice: '200000', maxPrice: '1000000' },
  { label: 'Trên 1 triệu', minPrice: '1000000', maxPrice: '' },
];

export const Filters: React.FC<FiltersProps> = ({
  filters,
  onFilterChange,
  onResetFilters,
  categories = DEFAULT_META_CATEGORIES,
  campuses = DEFAULT_META_CAMPUSES,
}) => {
  const [showMobileAdvanced, setShowMobileAdvanced] = useState(false);
  const [draftMin, setDraftMin] = useState(filters.minPrice || '');
  const [draftMax, setDraftMax] = useState(filters.maxPrice || '');

  useEffect(() => {
    setDraftMin(filters.minPrice || '');
  }, [filters.minPrice]);

  useEffect(() => {
    setDraftMax(filters.maxPrice || '');
  }, [filters.maxPrice]);

  const categoryNames = [
    'Tất cả',
    ...(categories.length > 0
      ? categories.map((c) => c.name)
      : DEFAULT_META_CATEGORIES.map((c) => c.name)),
  ];

  const universityOptions = campuses
    .filter((c) => c.type === 'university')
    .map((c) => ({
      value: extractCampusFilterValue(c.name),
      label: c.name,
    }));

  const campusOptions = [
    { value: '', label: 'Tất cả trường TNU' },
    ...(universityOptions.length > 0
      ? universityOptions
      : DEFAULT_META_CAMPUSES.filter((c) => c.type === 'university').map((c) => ({
          value: extractCampusFilterValue(c.name),
          label: c.name,
        }))),
  ];

  const sanitizePriceInput = (raw: string) => raw.replace(/[^\d]/g, '');

  const applyPriceRange = () => {
    const cleanMin = sanitizePriceInput(draftMin);
    const cleanMax = sanitizePriceInput(draftMax);
    let nextMin = cleanMin;
    let nextMax = cleanMax;
    if (cleanMin && cleanMax && Number(cleanMin) > Number(cleanMax)) {
      nextMin = cleanMax;
      nextMax = cleanMin;
      setDraftMin(nextMin);
      setDraftMax(nextMax);
    }
    if (nextMin !== (filters.minPrice || '') || nextMax !== (filters.maxPrice || '')) {
      onFilterChange({ minPrice: nextMin, maxPrice: nextMax });
    }
  };

  const handlePresetClick = (minPrice: string, maxPrice: string) => {
    const isSame = (filters.minPrice || '') === minPrice && (filters.maxPrice || '') === maxPrice;
    if (isSame) {
      setDraftMin('');
      setDraftMax('');
      onFilterChange({ minPrice: '', maxPrice: '' });
    } else {
      setDraftMin(minPrice);
      setDraftMax(maxPrice);
      onFilterChange({ minPrice, maxPrice });
    }
  };

  const advancedCount = [
    Boolean(filters.area),
    Boolean(filters.condition),
    Boolean(filters.status),
    Boolean(filters.minPrice || filters.maxPrice),
  ].filter(Boolean).length;

  const hasAnyFilter = Boolean(
    filters.category ||
      filters.campus ||
      filters.search ||
      filters.location ||
      filters.area ||
      filters.condition ||
      filters.minPrice ||
      filters.maxPrice ||
      filters.status ||
      filters.verifiedOnly ||
      filters.hideSold,
  );

  const handleReset = () => {
    setDraftMin('');
    setDraftMax('');
    if (onResetFilters) {
      onResetFilters();
    } else {
      onFilterChange({
        category: '',
        campus: '',
        search: '',
        location: '',
        area: '',
        condition: '',
        minPrice: '',
        maxPrice: '',
        status: '',
        verifiedOnly: false,
        hideSold: false,
        sortBy: 'newest',
      });
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-3 sm:p-4 mb-5 sm:mb-7 lg:mb-0 lg:px-5 lg:py-3.5 space-y-2.5 sm:space-y-3">
      {/* Row 1: Category Tabs */}
      <div className="flex items-center justify-start xl:justify-center gap-1.5 sm:gap-2 overflow-x-auto pb-2.5 sm:pb-3 border-b border-slate-100 scrollbar-thin">
        <div className="flex items-center gap-1.5 text-slate-500 font-medium text-xs sm:text-sm pr-1.5 shrink-0 whitespace-nowrap">
          <Filter className="w-4 h-4 text-slate-400 shrink-0" strokeWidth={1.75} />
          <span>Danh mục</span>
        </div>
        {categoryNames.map((cat) => {
          const isActive =
            (cat === 'Tất cả' && !filters.category) ||
            filters.category.toLowerCase() === cat.toLowerCase();
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onFilterChange({ category: cat === 'Tất cả' ? '' : cat })}
              className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition-colors shrink-0 border ${
                isActive
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200/70 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Row 2: Primary selects (Campus + mobile toggle; on md+ also Area, Condition, Status) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Campus dropdown */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/80 hover:border-slate-300 px-2.5 py-1.5 sm:py-2 rounded-xl text-xs flex-1 min-w-[160px] md:flex-initial md:w-52 transition-colors focus-within:bg-white focus-within:border-emerald-500">
            <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0" strokeWidth={1.75} />
            <select
              aria-label="Lọc theo trường"
              value={filters.campus}
              onChange={(e) => onFilterChange({ campus: e.target.value })}
              className="bg-transparent border-none text-slate-700 font-medium focus:outline-none cursor-pointer w-full truncate"
            >
              {campusOptions.map((c) => (
                <option key={c.value || 'all'} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Mobile toggle for advanced filters */}
          <button
            type="button"
            onClick={() => setShowMobileAdvanced((prev) => !prev)}
            className={`md:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors shrink-0 ${
              showMobileAdvanced || advancedCount > 0
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-50 text-slate-700 border-slate-200/80'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Bộ lọc nâng cao</span>
            {advancedCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                {advancedCount}
              </span>
            )}
            {showMobileAdvanced ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Desktop Area, Condition, Status selects */}
          <div className="hidden md:flex items-center gap-2 flex-wrap flex-1">
            {/* Area dropdown */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/80 hover:border-slate-300 px-2.5 py-2 rounded-xl text-xs w-40 transition-colors focus-within:bg-white focus-within:border-emerald-500">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" strokeWidth={1.75} />
              <select
                aria-label="Lọc theo khu vực/phường"
                value={filters.area || ''}
                onChange={(e) => onFilterChange({ area: e.target.value })}
                className="bg-transparent border-none text-slate-700 font-medium focus:outline-none cursor-pointer w-full truncate"
              >
                <option value="">Tất cả khu vực</option>
                {FILTER_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>

            {/* Condition dropdown */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/80 hover:border-slate-300 px-2.5 py-2 rounded-xl text-xs w-48 transition-colors focus-within:bg-white focus-within:border-emerald-500">
              <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" strokeWidth={1.75} />
              <select
                aria-label="Lọc theo tình trạng đồ"
                value={filters.condition || ''}
                onChange={(e) => onFilterChange({ condition: e.target.value })}
                className="bg-transparent border-none text-slate-700 font-medium focus:outline-none cursor-pointer w-full truncate"
              >
                <option value="">Tất cả tình trạng</option>
                {PRODUCT_CONDITION_OPTIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond}
                  </option>
                ))}
              </select>
            </div>

            {/* Status dropdown */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/80 hover:border-slate-300 px-2.5 py-2 rounded-xl text-xs w-36 transition-colors focus-within:bg-white focus-within:border-emerald-500">
              <CircleDot className="w-3.5 h-3.5 text-slate-400 shrink-0" strokeWidth={1.75} />
              <select
                aria-label="Lọc theo trạng thái"
                value={filters.status || ''}
                onChange={(e) => {
                  const val = e.target.value as '' | ProductStatus;
                  onFilterChange({
                    status: val,
                    ...(val === 'Đã bán' ? { hideSold: false } : {}),
                  });
                }}
                className="bg-transparent border-none text-slate-700 font-medium focus:outline-none cursor-pointer w-full truncate"
              >
                <option value="">Mọi trạng thái</option>
                {PRODUCT_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Desktop Reset Filter Button */}
          {hasAnyFilter && (
            <button
              type="button"
              onClick={handleReset}
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200/80 transition-colors shrink-0 ml-auto"
            >
              <X className="w-3.5 h-3.5" />
              <span>Xóa bộ lọc</span>
            </button>
          )}
        </div>

        {/* Collapsible on Mobile / Always slim row on Desktop: Area/Condition/Status (mobile) + Price Range + Checkboxes */}
        <div
          className={`${
            showMobileAdvanced ? 'flex' : 'hidden'
          } md:flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 pt-2 border-t border-slate-100`}
        >
          {/* Mobile-only Area, Condition, Status selects */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 md:hidden">
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/80 px-2.5 py-1.5 rounded-xl text-xs focus-within:bg-white focus-within:border-emerald-500">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" strokeWidth={1.75} />
              <select
                aria-label="Khu vực/Phường"
                value={filters.area || ''}
                onChange={(e) => onFilterChange({ area: e.target.value })}
                className="bg-transparent border-none text-slate-700 font-medium focus:outline-none cursor-pointer w-full truncate"
              >
                <option value="">Tất cả khu vực</option>
                {FILTER_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/80 px-2.5 py-1.5 rounded-xl text-xs focus-within:bg-white focus-within:border-emerald-500">
              <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" strokeWidth={1.75} />
              <select
                aria-label="Tình trạng đồ"
                value={filters.condition || ''}
                onChange={(e) => onFilterChange({ condition: e.target.value })}
                className="bg-transparent border-none text-slate-700 font-medium focus:outline-none cursor-pointer w-full truncate"
              >
                <option value="">Tất cả tình trạng</option>
                {PRODUCT_CONDITION_OPTIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/80 px-2.5 py-1.5 rounded-xl text-xs focus-within:bg-white focus-within:border-emerald-500">
              <CircleDot className="w-3.5 h-3.5 text-slate-400 shrink-0" strokeWidth={1.75} />
              <select
                aria-label="Trạng thái tin"
                value={filters.status || ''}
                onChange={(e) => {
                  const val = e.target.value as '' | ProductStatus;
                  onFilterChange({
                    status: val,
                    ...(val === 'Đã bán' ? { hideSold: false } : {}),
                  });
                }}
                className="bg-transparent border-none text-slate-700 font-medium focus:outline-none cursor-pointer w-full truncate"
              >
                <option value="">Mọi trạng thái</option>
                {PRODUCT_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Price Range quick chips + From - To inputs */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap mr-0.5">
              Khoảng giá:
            </span>
            {PRICE_PRESETS.map((preset) => {
              const active =
                (filters.minPrice || '') === preset.minPrice &&
                (filters.maxPrice || '') === preset.maxPrice;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handlePresetClick(preset.minPrice, preset.maxPrice)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-600 border-slate-200/80 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
            <div className="flex items-center gap-1 ml-0 sm:ml-1">
              <input
                type="text"
                inputMode="numeric"
                aria-label="Giá từ (VNĐ)"
                placeholder="Từ (đ)"
                value={draftMin}
                onChange={(e) => setDraftMin(sanitizePriceInput(e.target.value))}
                onBlur={applyPriceRange}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') applyPriceRange();
                }}
                className="w-24 bg-slate-50 border border-slate-200/80 rounded-lg px-2 py-1 text-[11px] text-slate-700 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-emerald-500 tabular-nums"
              />
              <span className="text-slate-400 text-xs">–</span>
              <input
                type="text"
                inputMode="numeric"
                aria-label="Giá đến (VNĐ)"
                placeholder="Đến (đ)"
                value={draftMax}
                onChange={(e) => setDraftMax(sanitizePriceInput(e.target.value))}
                onBlur={applyPriceRange}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') applyPriceRange();
                }}
                className="w-24 bg-slate-50 border border-slate-200/80 rounded-lg px-2 py-1 text-[11px] text-slate-700 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-emerald-500 tabular-nums"
              />
            </div>
          </div>

          {/* Checkboxes + mobile reset */}
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 cursor-pointer bg-slate-50 hover:bg-slate-100 border border-slate-200/80 px-2.5 py-1 rounded-lg transition-colors">
              <input
                type="checkbox"
                checked={!!filters.hideSold}
                onChange={(e) =>
                  onFilterChange({
                    hideSold: e.target.checked,
                    ...(e.target.checked && filters.status === 'Đã bán' ? { status: '' } : {}),
                  })
                }
                className="w-3.5 h-3.5 accent-emerald-600 rounded border-slate-300 cursor-pointer shrink-0"
              />
              <span className="text-[11px] font-medium text-slate-700 whitespace-nowrap">
                Ẩn đã bán
              </span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-lg transition-colors">
              <input
                type="checkbox"
                checked={filters.verifiedOnly}
                onChange={(e) => onFilterChange({ verifiedOnly: e.target.checked })}
                className="w-3.5 h-3.5 accent-emerald-600 rounded border-emerald-300 cursor-pointer shrink-0"
              />
              <span className="text-[11px] font-medium text-emerald-800 flex items-center gap-1 whitespace-nowrap">
                <CheckCircle className="w-3 h-3 text-emerald-600 shrink-0" strokeWidth={1.75} />
                SV đã xác thực
              </span>
            </label>

            {hasAnyFilter && (
              <button
                type="button"
                onClick={handleReset}
                className="md:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200/80 transition-colors ml-auto"
              >
                <X className="w-3 h-3" />
                <span>Xóa bộ lọc</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
