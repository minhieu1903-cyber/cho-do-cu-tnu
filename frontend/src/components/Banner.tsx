import React from 'react';
import { ShieldCheck, Zap, RefreshCw } from 'lucide-react';

interface BannerProps {
  onVerifyClick?: () => void;
  onOpenSafeMeetup?: () => void;
}

export const Banner: React.FC<BannerProps> = ({ onVerifyClick, onOpenSafeMeetup }) => {
  return (
    <div className="bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800 text-white py-12 px-4 sm:px-6 lg:px-8 mb-8 shadow-md">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 bg-emerald-900/60 backdrop-blur-md px-3.5 py-1.5 rounded-full text-emerald-200 text-xs font-medium mb-4 border border-emerald-600/30">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Cộng đồng sinh viên Đại học Thái Nguyên (TNU)
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-4 leading-tight">
            Chợ Đồ Cũ Sinh Viên Thái Nguyên Uy Tín & Tiết Kiệm
          </h1>
          <p className="text-emerald-100 text-base sm:text-lg mb-6 leading-relaxed">
            Nơi mua bán, trao đổi giáo trình, đồ phòng trọ, xe đạp, thiết bị học tập giữa các sinh viên ICTU, TUEE, TNUE, TNUS, TUMP, TUAF, TNUT nhanh chóng, an toàn và gần gũi.
          </p>
          <div className="flex flex-wrap gap-4 text-sm text-emerald-200">
            <button
              type="button"
              onClick={onVerifyClick}
              className="flex items-center gap-1.5 bg-emerald-900/40 hover:bg-emerald-900/80 px-3 py-1.5 rounded-xl border border-emerald-600/25 transition-all cursor-pointer text-left"
              title="Click để xác thực thẻ sinh viên"
            >
              <Zap className="w-4 h-4 text-yellow-300" />
              <span>Xác thực thẻ sinh viên TNU</span>
            </button>
            <button
              type="button"
              onClick={onOpenSafeMeetup}
              className="flex items-center gap-1.5 bg-emerald-900/40 hover:bg-emerald-900/80 px-3 py-1.5 rounded-xl border border-emerald-600/25 transition-all cursor-pointer text-left"
              title="Điểm hẹn giao dịch an toàn & Lọc khu vực"
            >
              <RefreshCw className="w-4 h-4 text-emerald-300" />
              <span>Giao dịch tại khu trọ / KTX</span>
            </button>
          </div>
        </div>

        <div className="bg-white/10 backdrop-blur-md border border-white/20 p-6 rounded-2xl w-full md:w-80 shadow-xl text-center">
          <div className="text-emerald-200 text-sm font-medium mb-1">Mỗi món đồ cũ sang tay</div>
          <div className="text-3xl font-extrabold text-white mb-2">Tiết kiệm 50% - 80%</div>
          <p className="text-xs text-emerald-100/80 mb-4">Giúp bạn tối ưu chi phí sinh hoạt trong suốt những năm tháng Đại học tại Thái Nguyên.</p>
          <div className="inline-block bg-white text-emerald-800 font-bold px-4 py-2 rounded-xl text-xs shadow">
            12+ Sản phẩm đang bán
          </div>
        </div>
      </div>
    </div>
  );
};
