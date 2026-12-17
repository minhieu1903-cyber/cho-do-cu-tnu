import React from 'react';
import { ShieldCheck } from 'lucide-react';

interface BannerProps {
  totalProducts?: number;
}

export const Banner: React.FC<BannerProps> = ({ totalProducts = 0 }) => {
  return (
    <div className="bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800 text-white py-8 sm:py-12 px-3 sm:px-6 lg:px-8 mb-5 sm:mb-8 shadow-md">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 sm:gap-8">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 bg-emerald-900/60 backdrop-blur-md px-3 sm:px-3.5 py-1.5 rounded-full text-emerald-200 text-xs font-medium mb-3 sm:mb-4 border border-emerald-600/30">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Cộng đồng sinh viên Đại học Thái Nguyên (TNU)</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight mb-3 sm:mb-4 leading-tight">
            Chợ Đồ Cũ Sinh Viên Thái Nguyên Uy Tín &amp; Tiết Kiệm
          </h1>
          <p className="text-emerald-100 text-sm sm:text-lg leading-relaxed">
            Nơi mua bán, trao đổi giáo trình, đồ phòng trọ, xe đạp, thiết bị học tập giữa các sinh viên ICTU, TUEBA, TNUE, TNUS, TUMP, TUAF, TNUT nhanh chóng, an toàn và gần gũi.
          </p>
        </div>

        <div className="bg-white/10 backdrop-blur-md border border-white/20 p-5 sm:p-6 rounded-2xl w-full md:w-80 shadow-xl text-center">
          <div className="text-emerald-200 text-sm font-medium mb-1">Mỗi món đồ cũ sang tay</div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white mb-2">Tiết kiệm 50% - 80%</div>
          <p className="text-xs text-emerald-100/80 mb-4">Giúp bạn tối ưu chi phí sinh hoạt trong suốt những năm tháng Đại học tại Thái Nguyên.</p>
          <div className="inline-block bg-white text-emerald-800 font-bold px-4 py-2 rounded-xl text-xs shadow tabular-nums">
            {totalProducts.toLocaleString('vi-VN')} Sản phẩm đang bán
          </div>
        </div>
      </div>
    </div>
  );
};
