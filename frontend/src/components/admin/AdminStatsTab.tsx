import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  ShieldCheck,
  ShoppingBag,
  Clock,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  AreaChart,
  Area,
  Cell,
} from 'recharts';
import { API_URL } from '../../config';
import type { AdminStatsResponse } from '../../types';

interface AdminStatsTabProps {
  refreshKey: number;
}

const CHART_COLORS = [
  '#059669',
  '#0d9488',
  '#10b981',
  '#475569',
  '#d97706',
  '#64748b',
  '#14b8a6',
  '#94a3b8',
];

export const AdminStatsTab: React.FC<AdminStatsTabProps> = ({ refreshKey }) => {
  const [data, setData] = useState<AdminStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const token =
        localStorage.getItem('tnu_access_token') || localStorage.getItem('access_token');
      const res = await fetch(`${API_URL}/api/admin/stats`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || 'Không thể tải dữ liệu thống kê');
      }
      const json: AdminStatsResponse = await res.json();
      setData(json);
    } catch (err: any) {
      setError(err?.message || 'Lỗi kết nối máy chủ');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats, refreshKey]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-2 text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" strokeWidth={1.75} />
        <span className="text-xs font-medium">Đang tổng hợp dữ liệu thống kê...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-3.5 bg-rose-50 border border-rose-200/80 text-rose-700 rounded-xl text-xs font-medium flex items-center gap-2">
        <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
        <span>{error || 'Không có dữ liệu thống kê.'}</span>
      </div>
    );
  }

  const { summary, productsByStatus, productsByCategory, productsByCampus, newProductsLast7Days } =
    data;

  const verifiedPercent =
    summary.totalUsers > 0
      ? Math.round((summary.verifiedUsers / summary.totalUsers) * 100)
      : 0;

  const statusMap = new Map(productsByStatus.map((s) => [s.status, s.count]));
  const totalPendingTasks =
    summary.pendingVerifications + summary.pendingReports + summary.pendingAppeals;

  return (
    <div className="space-y-5">
      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200/80 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500">Tổng người dùng</span>
            <Users className="w-4 h-4 text-slate-400" strokeWidth={1.75} />
          </div>
          <p className="text-2xl font-semibold tabular-nums text-slate-900">
            {summary.totalUsers}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            Chưa xác thực: {summary.unverifiedUsers} · Bị khóa: {summary.bannedUsers}
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500">SV đã xác thực</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" strokeWidth={1.75} />
          </div>
          <p className="text-2xl font-semibold tabular-nums text-slate-900">
            {summary.verifiedUsers}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            Chiếm {verifiedPercent}% tổng tài khoản
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500">Tổng tin đăng</span>
            <ShoppingBag className="w-4 h-4 text-teal-600" strokeWidth={1.75} />
          </div>
          <p className="text-2xl font-semibold tabular-nums text-slate-900">
            {summary.totalProducts}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            Bán: {statusMap.get('Đang bán') || 0} · Giữ chỗ: {statusMap.get('Đã giữ chỗ') || 0} · Xong:{' '}
            {statusMap.get('Đã bán') || 0}
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500">Chờ QTV xử lý</span>
            <Clock className="w-4 h-4 text-amber-500" strokeWidth={1.75} />
          </div>
          <p className="text-2xl font-semibold tabular-nums text-slate-900">
            {totalPendingTasks}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            Thẻ SV: {summary.pendingVerifications} · Báo cáo: {summary.pendingReports} · Kháng cáo:{' '}
            {summary.pendingAppeals}
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Chart 1: Products by Category */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-slate-900 mb-0.5">
            Số tin đăng theo danh mục
          </h4>
          <p className="text-xs text-slate-500 mb-4">Phân bố sản phẩm theo 6 nhóm đồ cũ sinh viên</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={productsByCategory} margin={{ top: 8, right: 12, left: -16, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis
                  dataKey="category"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  height={48}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: any) => [`${value} tin`, 'Số lượng']}
                  contentStyle={{
                    borderRadius: 10,
                    borderColor: '#e2e8f0',
                    fontSize: 12,
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.06)',
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={40}>
                  {productsByCategory.map((_, index) => (
                    <Cell key={`cat-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Products by Campus (Horizontal Bar) */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-slate-900 mb-0.5">
            Số tin đăng theo trường Đại học / Cơ sở
          </h4>
          <p className="text-xs text-slate-500 mb-4">Xếp hạng nguồn cung đồ cũ tại cụm ĐH Thái Nguyên</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={productsByCampus}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="campus"
                  width={120}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: any) => [`${value} tin`, 'Số lượng']}
                  contentStyle={{
                    borderRadius: 10,
                    borderColor: '#e2e8f0',
                    fontSize: 12,
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.06)',
                  }}
                />
                <Bar dataKey="count" fill="#0d9488" radius={[0, 6, 6, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 3: New Products Last 7 Days (Full Width) */}
        <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-slate-900 mb-0.5">
            Tin đăng mới 7 ngày gần nhất
          </h4>
          <p className="text-xs text-slate-500 mb-4">Xu hướng đăng bán đồ cũ theo ngày (giờ Việt Nam)</p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={newProductsLast7Days} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="tnuNewProductsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  labelFormatter={(label: any) => `Ngày ${label}`}
                  formatter={(value: any) => [`${value} tin mới`, 'Số lượng']}
                  contentStyle={{
                    borderRadius: 10,
                    borderColor: '#e2e8f0',
                    fontSize: 12,
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.06)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#059669"
                  strokeWidth={2}
                  fill="url(#tnuNewProductsFill)"
                  activeDot={{ r: 4, fill: '#059669', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
