import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  Save,
  X,
  Loader2,
  AlertCircle,
  Tag,
  GraduationCap,
  MapPin,
  Eye,
  EyeOff,
} from 'lucide-react';
import { API_URL } from '../../config';
import type { CampusItem, CampusType, CategoryItem } from '../../types';

interface AdminMetaTabProps {
  refreshKey: number;
  onMetaChange?: () => void;
}

export const AdminMetaTab: React.FC<AdminMetaTabProps> = ({
  refreshKey,
  onMetaChange,
}) => {
  const [subTab, setSubTab] = useState<'categories' | 'campuses'>('categories');
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [campuses, setCampuses] = useState<CampusItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Category create form
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatIcon, setEditCatIcon] = useState('');

  // Campus create form
  const [newCampusName, setNewCampusName] = useState('');
  const [newCampusType, setNewCampusType] = useState<CampusType>('university');
  const [newCampusAddress, setNewCampusAddress] = useState('');
  const [editingCampusId, setEditingCampusId] = useState<string | null>(null);
  const [editCampusName, setEditCampusName] = useState('');
  const [editCampusType, setEditCampusType] = useState<CampusType>('university');
  const [editCampusAddress, setEditCampusAddress] = useState('');

  const getToken = () =>
    localStorage.getItem('tnu_access_token') || localStorage.getItem('access_token');

  const fetchAllMeta = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const token = getToken();
      const headers = { Authorization: `Bearer ${token}` };
      const [catRes, campusRes] = await Promise.all([
        fetch(`${API_URL}/api/admin/categories`, { headers }),
        fetch(`${API_URL}/api/admin/campuses`, { headers }),
      ]);
      if (!catRes.ok || !campusRes.ok) {
        throw new Error('Không thể tải dữ liệu danh mục và trường/khu vực');
      }
      const [catData, campusData] = await Promise.all([catRes.json(), campusRes.json()]);
      setCategories(Array.isArray(catData) ? catData : []);
      setCampuses(Array.isArray(campusData) ? campusData : []);
    } catch (err: any) {
      setError(err?.message || 'Lỗi kết nối máy chủ');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllMeta();
  }, [fetchAllMeta, refreshKey]);

  const notifyParent = () => {
    if (onMetaChange) onMetaChange();
  };

  // ==================== CATEGORY HANDLERS ====================

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      setBusyId('create-cat');
      const res = await fetch(`${API_URL}/api/admin/categories`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          name: newCatName.trim(),
          icon: newCatIcon.trim() || null,
          isActive: true,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || 'Thêm danh mục thất bại');
      }
      setNewCatName('');
      setNewCatIcon('');
      await fetchAllMeta();
      notifyParent();
    } catch (err: any) {
      alert(err?.message || 'Lỗi thêm danh mục');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveCategory = async (id: string) => {
    if (!editCatName.trim()) return;
    try {
      setBusyId(id);
      const res = await fetch(`${API_URL}/api/admin/categories/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          name: editCatName.trim(),
          icon: editCatIcon.trim() || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || 'Cập nhật danh mục thất bại');
      }
      setEditingCatId(null);
      await fetchAllMeta();
      notifyParent();
    } catch (err: any) {
      alert(err?.message || 'Lỗi cập nhật danh mục');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleCategory = async (cat: CategoryItem) => {
    try {
      setBusyId(cat.id);
      const res = await fetch(`${API_URL}/api/admin/categories/${cat.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ isActive: !cat.isActive }),
      });
      if (!res.ok) throw new Error('Không thể đổi trạng thái danh mục');
      await fetchAllMeta();
      notifyParent();
    } catch (err: any) {
      alert(err?.message || 'Lỗi cập nhật');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteCategory = async (cat: CategoryItem) => {
    if (!window.confirm(`Bạn có chắc muốn xóa danh mục "${cat.name}"?`)) return;
    try {
      setBusyId(cat.id);
      const res = await fetch(`${API_URL}/api/admin/categories/${cat.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error('Không thể xóa danh mục');
      await fetchAllMeta();
      notifyParent();
    } catch (err: any) {
      alert(err?.message || 'Lỗi xóa danh mục');
    } finally {
      setBusyId(null);
    }
  };

  // ==================== CAMPUS HANDLERS ====================

  const handleCreateCampus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCampusName.trim()) return;
    try {
      setBusyId('create-campus');
      const res = await fetch(`${API_URL}/api/admin/campuses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          name: newCampusName.trim(),
          type: newCampusType,
          address: newCampusAddress.trim() || null,
          isActive: true,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || 'Thêm trường/khu vực thất bại');
      }
      setNewCampusName('');
      setNewCampusAddress('');
      await fetchAllMeta();
      notifyParent();
    } catch (err: any) {
      alert(err?.message || 'Lỗi thêm trường/khu vực');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveCampus = async (id: string) => {
    if (!editCampusName.trim()) return;
    try {
      setBusyId(id);
      const res = await fetch(`${API_URL}/api/admin/campuses/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          name: editCampusName.trim(),
          type: editCampusType,
          address: editCampusAddress.trim() || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || 'Cập nhật trường/khu vực thất bại');
      }
      setEditingCampusId(null);
      await fetchAllMeta();
      notifyParent();
    } catch (err: any) {
      alert(err?.message || 'Lỗi cập nhật trường/khu vực');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleCampus = async (campus: CampusItem) => {
    try {
      setBusyId(campus.id);
      const res = await fetch(`${API_URL}/api/admin/campuses/${campus.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ isActive: !campus.isActive }),
      });
      if (!res.ok) throw new Error('Không thể đổi trạng thái trường/khu vực');
      await fetchAllMeta();
      notifyParent();
    } catch (err: any) {
      alert(err?.message || 'Lỗi cập nhật');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteCampus = async (campus: CampusItem) => {
    if (!window.confirm(`Bạn có chắc muốn xóa "${campus.name}"?`)) return;
    try {
      setBusyId(campus.id);
      const res = await fetch(`${API_URL}/api/admin/campuses/${campus.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error('Không thể xóa trường/khu vực');
      await fetchAllMeta();
      notifyParent();
    } catch (err: any) {
      alert(err?.message || 'Lỗi xóa trường/khu vực');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSubTab('categories')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-2 transition ${
            subTab === 'categories'
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
          }`}
        >
          <Tag className="w-3.5 h-3.5" />
          Danh mục sản phẩm ({categories.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('campuses')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-2 transition ${
            subTab === 'campuses'
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5" />
          Trường ĐH & Khu vực TNU ({campuses.length})
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
        </div>
      ) : subTab === 'categories' ? (
        <div className="space-y-4">
          {/* Add Category Form */}
          <form
            onSubmit={handleCreateCategory}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row gap-3"
          >
            <input
              type="text"
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Tên danh mục mới (vd: Nhạc cụ)"
              className="flex-1 px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              value={newCatIcon}
              onChange={(e) => setNewCatIcon(e.target.value)}
              placeholder="Icon (tùy chọn, vd: Music)"
              className="sm:w-44 px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={busyId === 'create-cat'}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              Thêm danh mục
            </button>
          </form>

          {/* Categories Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3 font-bold">Tên danh mục</th>
                    <th className="px-4 py-3 font-bold">Slug</th>
                    <th className="px-4 py-3 font-bold">Icon</th>
                    <th className="px-4 py-3 font-bold">Trạng thái</th>
                    <th className="px-4 py-3 font-bold text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {categories.map((cat) => {
                    const isEditing = editingCatId === cat.id;
                    const isBusy = busyId === cat.id;
                    return (
                      <tr key={cat.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                        <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editCatName}
                              onChange={(e) => setEditCatName(e.target.value)}
                              className="w-full px-2.5 py-1.5 border border-emerald-400 rounded-lg bg-white dark:bg-slate-800"
                            />
                          ) : (
                            cat.name
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-500 font-mono">{cat.slug}</td>
                        <td className="px-4 py-3 text-slate-500">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editCatIcon}
                              onChange={(e) => setEditCatIcon(e.target.value)}
                              className="w-28 px-2.5 py-1.5 border border-emerald-400 rounded-lg bg-white dark:bg-slate-800"
                            />
                          ) : (
                            cat.icon || '—'
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleCategory(cat)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold border transition ${
                              cat.isActive
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                            }`}
                          >
                            {cat.isActive ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                            {cat.isActive ? 'Đang hiện' : 'Đang ẩn'}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleSaveCategory(cat.id)}
                                  className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                                  title="Lưu"
                                >
                                  <Save className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingCatId(null)}
                                  className="p-1.5 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300"
                                  title="Hủy"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setEditingCatId(cat.id);
                                    setEditCatName(cat.name);
                                    setEditCatIcon(cat.icon || '');
                                  }}
                                  className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700"
                                  title="Sửa"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleDeleteCategory(cat)}
                                  className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100"
                                  title="Xóa"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Add Campus Form */}
          <form
            onSubmit={handleCreateCampus}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
          >
            <input
              type="text"
              required
              value={newCampusName}
              onChange={(e) => setNewCampusName(e.target.value)}
              placeholder="Tên trường / khu vực"
              className="px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-500"
            />
            <select
              value={newCampusType}
              onChange={(e) => setNewCampusType(e.target.value as CampusType)}
              className="px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-500"
            >
              <option value="university">Trường Đại học</option>
              <option value="area">Khu vực trọ</option>
            </select>
            <input
              type="text"
              value={newCampusAddress}
              onChange={(e) => setNewCampusAddress(e.target.value)}
              placeholder="Địa chỉ (tùy chọn)"
              className="px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={busyId === 'create-campus'}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              Thêm địa điểm
            </button>
          </form>

          {/* Campuses Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3 font-bold">Tên trường / khu vực</th>
                    <th className="px-4 py-3 font-bold">Loại</th>
                    <th className="px-4 py-3 font-bold">Địa chỉ</th>
                    <th className="px-4 py-3 font-bold">Trạng thái</th>
                    <th className="px-4 py-3 font-bold text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {campuses.map((campus) => {
                    const isEditing = editingCampusId === campus.id;
                    const isBusy = busyId === campus.id;
                    return (
                      <tr key={campus.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                        <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editCampusName}
                              onChange={(e) => setEditCampusName(e.target.value)}
                              className="w-full px-2.5 py-1.5 border border-emerald-400 rounded-lg bg-white dark:bg-slate-800"
                            />
                          ) : (
                            campus.name
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {isEditing ? (
                            <select
                              value={editCampusType}
                              onChange={(e) => setEditCampusType(e.target.value as CampusType)}
                              className="px-2 py-1.5 border border-emerald-400 rounded-lg bg-white dark:bg-slate-800"
                            >
                              <option value="university">Trường ĐH</option>
                              <option value="area">Khu vực trọ</option>
                            </select>
                          ) : campus.type === 'university' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 font-semibold">
                              <GraduationCap className="w-3 h-3" /> Trường ĐH
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 font-semibold">
                              <MapPin className="w-3 h-3" /> Khu vực trọ
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editCampusAddress}
                              onChange={(e) => setEditCampusAddress(e.target.value)}
                              className="w-full px-2.5 py-1.5 border border-emerald-400 rounded-lg bg-white dark:bg-slate-800"
                            />
                          ) : (
                            campus.address || '—'
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleCampus(campus)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold border transition ${
                              campus.isActive
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                            }`}
                          >
                            {campus.isActive ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                            {campus.isActive ? 'Đang hiện' : 'Đang ẩn'}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleSaveCampus(campus.id)}
                                  className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                                  title="Lưu"
                                >
                                  <Save className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingCampusId(null)}
                                  className="p-1.5 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300"
                                  title="Hủy"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setEditingCampusId(campus.id);
                                    setEditCampusName(campus.name);
                                    setEditCampusType(campus.type);
                                    setEditCampusAddress(campus.address || '');
                                  }}
                                  className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700"
                                  title="Sửa"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleDeleteCampus(campus)}
                                  className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100"
                                  title="Xóa"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
