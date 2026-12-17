import React from 'react';
import { X, Sparkles, User, MessageSquare, Heart } from 'lucide-react';

interface NotificationModalProps {
  type: 'ai' | 'login' | 'chat' | 'favorites' | null;
  isOpen: boolean;
  onClose: () => void;
  favoritesCount: number;
}

export const NotificationModal: React.FC<NotificationModalProps> = ({
  type,
  isOpen,
  onClose,
  favoritesCount,
}) => {
  if (!isOpen || !type) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in duration-200 text-center relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {type === 'ai' && (
          <div className="space-y-4 pt-2">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl mx-auto flex items-center justify-center shadow-inner">
              <Sparkles className="w-8 h-8 animate-pulse" />
            </div>
            <h3 className="text-xl font-bold text-slate-900">Tính năng Đăng tin AI</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Hệ thống AI tự động nhận diện ảnh sản phẩm, tự sinh tiêu đề chuẩn SEO, gợi ý mức giá thanh lý tối ưu dựa trên dữ liệu sinh viên Thái Nguyên sẽ chính thức ra mắt ở <span className="font-bold text-emerald-700">chặng tiếp theo</span>!
            </p>
            <button
              onClick={onClose}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl shadow-md transition-all"
            >
              Đã hiểu, chờ đón chặng tiếp theo
            </button>
          </div>
        )}

        {type === 'login' && (
          <div className="space-y-4 pt-2">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl mx-auto flex items-center justify-center shadow-inner">
              <User className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-slate-900">Xác thực Sinh viên TNU</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Đăng nhập bằng tài khoản email sinh viên các trường Đại học Thái Nguyên (<code className="bg-slate-100 px-1.5 py-0.5 rounded text-emerald-700 font-mono text-xs">@ictu.edu.vn</code>, <code className="bg-slate-100 px-1.5 py-0.5 rounded text-emerald-700 font-mono text-xs">@tnue.edu.vn</code>...) để nhận tích xanh uy tín sẽ có mặt ở chặng tiếp theo.
            </p>
            <button
              onClick={onClose}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl shadow-md transition-all"
            >
              Đóng
            </button>
          </div>
        )}

        {type === 'chat' && (
          <div className="space-y-4 pt-2">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl mx-auto flex items-center justify-center shadow-inner">
              <MessageSquare className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-slate-900">Nhắn tin trực tiếp</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Hệ thống phòng chat trực tiếp thời gian thực giữa người mua và sinh viên bán hàng trong hệ thống chợ đồ cũ TNU đang được phát triển hoàn thiện ở chặng sau.
            </p>
            <button
              onClick={onClose}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl shadow-md transition-all"
            >
              Trở về chợ đồ cũ
            </button>
          </div>
        )}

        {type === 'favorites' && (
          <div className="space-y-4 pt-2">
            <div className="w-16 h-16 bg-red-100 text-red-500 rounded-2xl mx-auto flex items-center justify-center shadow-inner">
              <Heart className="w-8 h-8 fill-current" />
            </div>
            <h3 className="text-xl font-bold text-slate-900">Sản phẩm yêu thích</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Bạn đang lưu <span className="font-bold text-red-600">{favoritesCount}</span> sản phẩm trong danh sách quan tâm trên trình duyệt (<code className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-800 font-mono text-xs">localStorage</code>).
            </p>
            <button
              onClick={onClose}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl shadow-md transition-all"
            >
              Tiếp tục xem sản phẩm
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
