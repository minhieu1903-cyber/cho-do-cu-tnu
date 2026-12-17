import React, { useState, useEffect, useRef } from 'react';
import { X, ShieldCheck, Upload, Loader2, AlertCircle, CheckCircle2, User, Hash, Building, FileText } from 'lucide-react';
import { API_URL } from '../config';
import { compressImage } from '../utils/imageCompress';

const MAX_STUDENT_CARD_BYTES = 5 * 1024 * 1024;
const ALLOWED_CARD_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface VerifyStudentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updatedUser: any) => void;
  user?: any | null;
}

export const VerifyStudentModal: React.FC<VerifyStudentModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  user,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<any | null>(null);
  const closeTimeoutRef = useRef<number | null>(null);

  const resetState = () => {
    if (closeTimeoutRef.current !== null) {
      window.clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setFile(null);
    setLoading(false);
    setError(null);
    setAiResult(null);
  };

  useEffect(() => {
    if (!isOpen) {
      resetState();
    }
  }, [isOpen]);

  useEffect(() => {
    resetState();
  }, [user?.id]);

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current !== null) {
        window.clearTimeout(closeTimeoutRef.current);
      }
    };
  }, []);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const f = e.target.files[0];
      e.target.value = '';
      if (!ALLOWED_CARD_TYPES.includes(f.type)) {
        setError('Chỉ chấp nhận định dạng ảnh JPG, PNG hoặc WEBP.');
        return;
      }
      try {
        const compressed = await compressImage(f, 1280, 0.82);
        if (compressed.size > MAX_STUDENT_CARD_BYTES) {
          setError('Ảnh thẻ sinh viên vượt quá giới hạn tối đa 5MB. Vui lòng chọn ảnh nhẹ hơn.');
          return;
        }
        const nextUrl = URL.createObjectURL(compressed);
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return nextUrl;
        });
        setFile(compressed);
        setError(null);
        setAiResult(null);
      } catch {
        setError('Không thể xử lý tệp ảnh vừa chọn.');
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Vui lòng chọn ảnh thẻ sinh viên');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('tnu_access_token');
      const formData = new FormData();
      formData.append('studentCard', file);

      const response = await fetch(`${API_URL}/api/auth/verify-student`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Xác thực thất bại');
      }

      setAiResult(data.aiResult);
      if (data.verified) {
        closeTimeoutRef.current = window.setTimeout(() => {
          closeTimeoutRef.current = null;
          onSuccess(data.user);
          onClose();
        }, 3000);
      } else if (data.user) {
        onSuccess(data.user);
      }
    } catch (err: any) {
      setError(err.message || 'Không thể xác thực thẻ sinh viên.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 animate-in fade-in zoom-in duration-200 relative max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center shadow-inner">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Xác thực Thẻ Sinh Viên TNU</h2>
            <p className="text-xs text-slate-500">Tải ảnh thẻ sinh viên để AI quét và nhận tích xanh uy tín</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
              Ảnh chụp Thẻ Sinh Viên / Giấy tờ xác nhận
            </label>
            {previewUrl ? (
              <div className="relative aspect-video rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                <img src={previewUrl} alt="student card preview" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    setPreviewUrl((prev) => {
                      if (prev) URL.revokeObjectURL(prev);
                      return null;
                    });
                    setFile(null);
                    setError(null);
                    setAiResult(null);
                  }}
                  className="absolute top-2 right-2 bg-red-600 text-white p-1.5 rounded-full text-xs font-bold"
                >
                  Chọn lại
                </button>
              </div>
            ) : (
              <label className="border-2 border-dashed border-emerald-300 hover:border-emerald-500 rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer bg-emerald-50/40 hover:bg-emerald-50 transition-colors text-emerald-700">
                <Upload className="w-8 h-8 mb-2 text-emerald-600" />
                <span className="text-xs font-semibold">Nhấn để tải lên ảnh thẻ sinh viên</span>
                <span className="text-[10px] text-slate-400 mt-1">JPG, PNG, WEBP tối đa 5MB</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileChange} className="hidden" />
              </label>
            )}
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          {/* AI scanning state */}
          {loading && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-2">
              <Loader2 className="w-8 h-8 text-emerald-600 animate-spin mx-auto" />
              <p className="text-xs font-bold text-emerald-900">AI Gemini đang quét và trích xuất thông tin thẻ sinh viên TNU...</p>
              <p className="text-[11px] text-emerald-700">Đang đọc họ tên, MSSV, trường đại học từ ảnh...</p>
            </div>
          )}

          {/* AI Result display */}
          {aiResult && (
            <div className={`p-4 rounded-2xl border space-y-3 text-xs ${
              aiResult.isValidStudentCard
                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}>
              <div className="flex items-center gap-2 font-bold text-sm">
                {aiResult.isValidStudentCard ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>Xác thực thẻ sinh viên thành công!</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                    <span>Không thể xác thực thẻ hợp lệ</span>
                  </>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-white/80 p-3 rounded-xl border border-slate-200 text-slate-800">
                <div className="flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span><strong>Họ tên:</strong> {aiResult.fullName || 'Không xác định'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Hash className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span><strong>MSSV:</strong> {aiResult.studentId || 'Không xác định'}</span>
                </div>
                <div className="col-span-full flex items-center gap-2">
                  <Building className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span><strong>Trường:</strong> {aiResult.university || 'Không xác định'}</span>
                </div>
              </div>

              {aiResult.reason && (
                <div className="flex items-start gap-1.5 italic text-slate-700 bg-white/60 p-2.5 rounded-lg border border-slate-200">
                  <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>"{aiResult.reason}"</span>
                </div>
              )}

              {aiResult.isValidStudentCard && (
                <p className="text-emerald-700 font-semibold text-center pt-1">
                  ✨ Đã cập nhật tích xanh sinh viên trên tài khoản của bạn!
                </p>
              )}
            </div>
          )}

          {!aiResult && (
            <button
              type="submit"
              disabled={loading || !file}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl text-xs shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang quét AI...</span>
                </>
              ) : (
                <span>Gửi xác thực thẻ sinh viên</span>
              )}
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
