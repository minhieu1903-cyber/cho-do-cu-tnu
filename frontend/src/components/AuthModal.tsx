import React, { useState, useEffect } from 'react';
import { X, User, Lock, Mail, Phone, MapPin, Building, Sparkles, AlertCircle, Loader2, ShieldCheck } from 'lucide-react';
import { API_URL } from '../config';
import { DEFAULT_META_CAMPUSES } from '../constants/tnu';
import type { CampusItem } from '../types';
import { compressImage } from '../utils/imageCompress';

const MAX_STUDENT_CARD_BYTES = 5 * 1024 * 1024;
const ALLOWED_CARD_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: any, token: string) => void;
  initialTab?: 'login' | 'register';
  user?: any | null;
  campuses?: CampusItem[];
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialTab = 'login',
  user,
  campuses = DEFAULT_META_CAMPUSES,
}) => {
  const universityOptions = campuses
    .filter((c) => c.type === 'university' && c.isActive !== false)
    .map((c) => c.name);
  const resolvedUniversities =
    universityOptions.length > 0
      ? universityOptions
      : DEFAULT_META_CAMPUSES.filter((c) => c.type === 'university').map((c) => c.name);
  const defaultUniversity = resolvedUniversities[0] || '';
  const [activeTab, setActiveTab] = useState<'login' | 'register'>(initialTab);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  // Register state
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regFullName, setRegFullName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regUniversity, setRegUniversity] = useState(defaultUniversity);
  const [regArea, setRegArea] = useState('Khu trọ Z115, Tân Thịnh');
  const [regStudentId, setRegStudentId] = useState('');
  const [regFile, setRegFile] = useState<File | null>(null);
  const [regError, setRegError] = useState<string | null>(null);
  const [regLoading, setRegLoading] = useState(false);

  const resetFormState = () => {
    setLoginEmail('');
    setLoginPassword('');
    setLoginError(null);
    setLoginLoading(false);
    setRegEmail('');
    setRegPassword('');
    setRegFullName('');
    setRegPhone('');
    setRegUniversity(defaultUniversity);
    setRegArea('Khu trọ Z115, Tân Thịnh');
    setRegStudentId('');
    setRegFile(null);
    setRegError(null);
    setRegLoading(false);
  };

  useEffect(() => {
    if (!isOpen) {
      resetFormState();
    } else {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    resetFormState();
  }, [user?.id]);

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);

    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Đăng nhập thất bại');
      }

      localStorage.setItem('tnu_access_token', data.accessToken);
      onSuccess(data.user, data.accessToken);
      onClose();
    } catch (err: any) {
      setLoginError(err.message || 'Không thể kết nối đến máy chủ.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegLoading(true);
    setRegError(null);

    try {
      const formData = new FormData();
      formData.append('email', regEmail);
      formData.append('password', regPassword);
      formData.append('fullName', regFullName);
      if (regPhone) formData.append('phone', regPhone);
      if (regUniversity) formData.append('university', regUniversity);
      if (regArea) formData.append('area', regArea);
      if (regStudentId) formData.append('studentId', regStudentId);
      if (regFile) formData.append('studentCard', regFile);

      const response = await fetch(`${API_URL}/api/auth/register`, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Đăng ký tài khoản thất bại');
      }

      localStorage.setItem('tnu_access_token', data.accessToken);
      onSuccess(data.user, data.accessToken);
      onClose();
    } catch (err: any) {
      setRegError(err.message || 'Không thể kết nối đến máy chủ.');
    } finally {
      setRegLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-slate-200 animate-in fade-in zoom-in duration-200 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Branding */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 bg-emerald-600 text-white rounded-2xl flex items-center justify-center shadow-md shadow-emerald-600/20">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Cổng Sinh Viên TNU</h2>
            <p className="text-xs text-slate-500">Đăng nhập hoặc Đăng ký tài khoản chợ đồ cũ</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex bg-slate-100 p-1 rounded-2xl mb-6">
          <button
            type="button"
            onClick={() => setActiveTab('login')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
              activeTab === 'login'
                ? 'bg-white text-emerald-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('register')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
              activeTab === 'register'
                ? 'bg-white text-emerald-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Đăng ký sinh viên
          </button>
        </div>

        {/* Login Form */}
        {activeTab === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-emerald-600" />
                <span>Email sinh viên / tài khoản</span>
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="vd: sinhvien@ictu.edu.vn"
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                <span>Mật khẩu</span>
              </label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {loginError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl text-xs shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50 mt-2"
            >
              {loginLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang đăng nhập...</span>
                </>
              ) : (
                <span>Đăng nhập ngay</span>
              )}
            </button>
          </form>
        )}

        {/* Register Form */}
        {activeTab === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3.5 max-h-[60vh] overflow-y-auto pr-1">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-emerald-600" />
                <span>Họ và tên sinh viên *</span>
              </label>
              <input
                type="text"
                required
                value={regFullName}
                onChange={(e) => setRegFullName(e.target.value)}
                placeholder="vd: Nguyễn Văn A"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-emerald-600" />
                <span>Email sinh viên *</span>
              </label>
              <input
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="vd: sv@ictu.edu.vn"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                <span>Mật khẩu *</span>
              </label>
              <input
                type="password"
                required
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Số điện thoại</span>
                </label>
                <input
                  type="text"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="0987xxxxxx"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <span>Mã sinh viên</span>
                </label>
                <input
                  type="text"
                  value={regStudentId}
                  onChange={(e) => setRegStudentId(e.target.value)}
                  placeholder="DTCxxxx"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-emerald-600" />
                <span>Trường Đại học (TNU Campus)</span>
              </label>
              <select
                value={regUniversity}
                onChange={(e) => setRegUniversity(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-500 focus:outline-none"
              >
                {regUniversity && !resolvedUniversities.includes(regUniversity) && (
                  <option value={regUniversity}>{regUniversity}</option>
                )}
                {resolvedUniversities.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                <span>Khu vực trọ tại Thái Nguyên</span>
              </label>
              <input
                type="text"
                value={regArea}
                onChange={(e) => setRegArea(e.target.value)}
                placeholder="vd: Khu trọ Z115, Tân Thịnh, Mỏ Bạch..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1 bg-emerald-50/60 p-3 rounded-xl border border-emerald-200">
              <label className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>Ảnh thẻ sinh viên (Nhận tích xanh uy tín)</span>
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={async (e) => {
                  const selected = e.target.files?.[0];
                  if (!selected) return;
                  setRegError(null);
                  if (!ALLOWED_CARD_TYPES.includes(selected.type)) {
                    setRegError('Chỉ chấp nhận định dạng ảnh JPG, PNG hoặc WEBP.');
                    setRegFile(null);
                    e.target.value = '';
                    return;
                  }
                  try {
                    const compressed = await compressImage(selected, 1280, 0.82);
                    if (compressed.size > MAX_STUDENT_CARD_BYTES) {
                      setRegError('Ảnh thẻ sinh viên vượt quá giới hạn tối đa 5MB.');
                      setRegFile(null);
                      e.target.value = '';
                      return;
                    }
                    setRegFile(compressed);
                  } catch {
                    setRegError('Không thể xử lý tệp ảnh vừa chọn.');
                    setRegFile(null);
                    e.target.value = '';
                  }
                }}
                className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-emerald-600 file:text-white hover:file:bg-emerald-700 cursor-pointer"
              />
              <p className="text-[10px] text-emerald-800/80">
                Định dạng JPG, PNG, WEBP — tối đa 5MB
              </p>
            </div>

            {regError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                <span>{regError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={regLoading}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl text-xs shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50 mt-3"
            >
              {regLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang đăng ký tài khoản...</span>
                </>
              ) : (
                <span>Đăng ký tài khoản sinh viên</span>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
