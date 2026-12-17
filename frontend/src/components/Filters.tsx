import React from 'react';
import type { CampusItem, CategoryItem, FilterState } from '../types';
import { Filter, GraduationCap, ArrowUpDown, CheckCircle } from 'lucide-react';
import {
  DEFAULT_META_CAMPUSES,
  DEFAULT_META_CATEGORIES,
  extractCampusFilterValue,
} from '../constants/tnu';

interface FiltersProps {
  filters: FilterState;
  onFilterChange: (newFilters: Partial<FilterState>) => void;
  categories?: CategoryItem[];
  campuses?: CampusItem[];
}

export const Filters: React.FC<FiltersProps> = ({
  filters,
  onFilterChange,
  categories = DEFAULT_META_CATEGORIES,
  campuses = DEFAULT_META_CAMPUSES,
}) => {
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
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 mb-7">
      {/* Category Tabs */}
      <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-3.5 mb-3.5 border-b border-slate-100 scrollbar-thin">
        <div className="flex items-center gap-1.5 text-slate-500 font-medium text-xs sm:text-sm pr-1.5 shrink-0">
          <Filter className="w-4 h-4 text-slate-400" strokeWidth={1.75} />
          <span>Danh mục</span>
        </div>
        {categoryNames.map((cat) => {
          const isActive = (cat === 'Tất cả' && !filters.category) || filters.category.toLowerCase() === cat.toLowerCase();
          return (
            <button
              key={cat}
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

      {/* Campus & Sorting & Verified Filter */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          {/* Campus dropdown */}
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200/80 hover:border-slate-300 px-3 py-2 rounded-xl text-xs sm:text-sm w-full sm:w-auto transition-colors focus-within:bg-white focus-within:border-emerald-500">
            <GraduationCap className="w-4 h-4 text-slate-400 shrink-0" strokeWidth={1.75} />
            <select
              value={filters.campus}
              onChange={(e) => onFilterChange({ campus: e.target.value })}
              className="bg-transparent border-none text-slate-700 font-medium focus:outline-none cursor-pointer w-full sm:w-56"
            >
              {campusOptions.map((c) => (
                <option key={c.value || 'all'} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Sort dropdown */}
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200/80 hover:border-slate-300 px-3 py-2 rounded-xl text-xs sm:text-sm w-full sm:w-auto transition-colors focus-within:bg-white focus-within:border-emerald-500">
            <ArrowUpDown className="w-4 h-4 text-slate-400 shrink-0" strokeWidth={1.75} />
            <select
              value={filters.sortBy}
              onChange={(e) => onFilterChange({ sortBy: e.target.value as any })}
              className="bg-transparent border-none text-slate-700 font-medium focus:outline-none cursor-pointer w-full sm:w-40"
            >
              <option value="newest">Mới đăng trước</option>
              <option value="price-asc">Giá thấp đến cao</option>
              <option value="price-desc">Giá cao đến thấp</option>
            </select>
          </div>
        </div>

        {/* Checkboxes: Hide sold & Verified student */}
        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <label className="flex items-center gap-2 cursor-pointer bg-slate-50 hover:bg-slate-100 border border-slate-200/80 px-3 py-2 rounded-xl transition-colors">
            <input
              type="checkbox"
              checked={!!(filters as any).hideSold}
              onChange={(e) => onFilterChange({ hideSold: e.target.checked } as any)}
              className="w-4 h-4 accent-emerald-600 rounded border-slate-300 cursor-pointer"
            />
            <span className="text-xs font-medium text-slate-700">
              Ẩn sản phẩm đã bán
            </span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-200/80 px-3 py-2 rounded-xl transition-colors">
            <input
              type="checkbox"
              checked={filters.verifiedOnly}
              onChange={(e) => onFilterChange({ verifiedOnly: e.target.checked })}
              className="w-4 h-4 accent-emerald-600 rounded border-emerald-300 cursor-pointer"
            />
            <span className="text-xs font-medium text-emerald-800 flex items-center gap-1">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600" strokeWidth={1.75} />
              Chỉ hiện SV đã xác thực
            </span>
          </label>
        </div>
      </div>
    </div>
  );
};
