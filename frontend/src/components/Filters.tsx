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
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 mb-8">
      {/* Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-4 border-b border-slate-100 scrollbar-thin">
        <div className="flex items-center gap-1.5 text-slate-500 font-semibold text-sm px-2 shrink-0">
          <Filter className="w-4 h-4 text-emerald-600" />
          <span>Danh mục:</span>
        </div>
        {categoryNames.map((cat) => {
          const isActive = (cat === 'Tất cả' && !filters.category) || filters.category.toLowerCase() === cat.toLowerCase();
          return (
            <button
              key={cat}
              onClick={() => onFilterChange({ category: cat === 'Tất cả' ? '' : cat })}
              className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all shrink-0 ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Campus & Sorting & Verified Filter */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Campus dropdown */}
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-sm w-full sm:w-auto">
            <GraduationCap className="w-4 h-4 text-emerald-600 shrink-0" />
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
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-sm w-full sm:w-auto">
            <ArrowUpDown className="w-4 h-4 text-emerald-600 shrink-0" />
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
        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          <label className="flex items-center gap-2 cursor-pointer bg-slate-100 hover:bg-slate-200/70 border border-slate-200 px-3.5 py-2 rounded-xl transition-colors">
            <input
              type="checkbox"
              checked={!!(filters as any).hideSold}
              onChange={(e) => onFilterChange({ hideSold: e.target.checked } as any)}
              className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
            />
            <span className="text-xs sm:text-sm font-semibold text-slate-700">
              Ẩn sản phẩm đã bán
            </span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer bg-emerald-50 hover:bg-emerald-100/70 border border-emerald-200 px-3.5 py-2 rounded-xl transition-colors">
            <input
              type="checkbox"
              checked={filters.verifiedOnly}
              onChange={(e) => onFilterChange({ verifiedOnly: e.target.checked })}
              className="w-4 h-4 text-emerald-600 rounded border-emerald-300 focus:ring-emerald-500 cursor-pointer"
            />
            <span className="text-xs sm:text-sm font-semibold text-emerald-900 flex items-center gap-1">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              Chỉ hiện SV đã xác thực
            </span>
          </label>
        </div>
      </div>
    </div>
  );
};
