import { useState, useEffect } from 'react';
import { Plus, Search, Edit3, Trash2, Globe, X, Save } from 'lucide-react';
import type { WorldSetting } from '../types';
import { WORLD_CATEGORIES } from '../types';

interface Props {
  novelId: number;
}

type Category = WorldSetting['category'];
const CATEGORIES = Object.entries(WORLD_CATEGORIES) as [Category, string][];

const CATEGORY_ICONS: Record<Category, string> = {
  rule: '⚡', location: '🗺️', item: '🗝️',
  faction: '⚔️', culture: '🎭', history: '📜', other: '📌',
};

export default function WorldPage({ novelId }: Props) {
  const [settings, setSettings] = useState<WorldSetting[]>([]);
  const [activeCategory, setActiveCategory] = useState<Category | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [form, setForm] = useState({ category: 'rule' as Category, title: '', content: '' });
  const [saving, setSaving] = useState(false);

  const fetchSettings = async () => {
    const res = await fetch(`./api/novels/${novelId}/world`);
    const data = await res.json();
    setSettings(Array.isArray(data) ? data : []);
  };

  useEffect(() => { fetchSettings(); }, [novelId]);

  const handleSave = async () => {
    if (!form.title.trim()) { alert('请输入标题'); return; }
    setSaving(true);
    try {
      if (isNew) {
        await fetch(`./api/novels/${novelId}/world`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        });
      } else if (editingId) {
        await fetch(`./api/world/${editingId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        });
      }
      await fetchSettings();
      setIsNew(false);
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定删除此设定？')) return;
    await fetch(`./api/world/${id}`, { method: 'DELETE' });
    if (editingId === id) setEditingId(null);
    await fetchSettings();
  };

  const startEdit = (setting: WorldSetting) => {
    setIsNew(false);
    setEditingId(setting.id);
    setForm({ category: setting.category, title: setting.title, content: setting.content });
  };

  const startNew = () => {
    setIsNew(true);
    setEditingId(null);
    setForm({ category: (activeCategory === 'all' ? 'other' : activeCategory) as Category, title: '', content: '' });
  };

  const filtered = settings.filter(s => {
    const matchCat = activeCategory === 'all' || s.category === activeCategory;
    const matchSearch = !searchQuery || s.title.toLowerCase().includes(searchQuery.toLowerCase()) || s.content.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchSearch;
  });

  const countByCategory = (cat: Category) => settings.filter(s => s.category === cat).length;

  return (
    <div className="flex h-full overflow-hidden bg-gray-50">
      {/* 左侧分类 */}
      <div className="w-44 shrink-0 bg-white border-r border-gray-100 flex flex-col">
        <div className="px-3 py-3 border-b border-gray-100">
          <p className="text-sm font-semibold text-gray-700">世界观</p>
          <p className="text-xs text-gray-400 mt-0.5">{settings.length} 条设定</p>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          <button
            onClick={() => setActiveCategory('all')}
            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm transition-colors mb-1 ${
              activeCategory === 'all' ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Globe size={14} />
            <span className="flex-1 text-left text-xs">全部</span>
            <span className="text-xs text-gray-400">{settings.length}</span>
          </button>
          {CATEGORIES.map(([cat, label]) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm transition-colors mb-0.5 ${
                activeCategory === cat ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <span className="text-sm">{CATEGORY_ICONS[cat]}</span>
              <span className="flex-1 text-left text-xs">{label}</span>
              {countByCategory(cat) > 0 && (
                <span className="text-xs text-gray-400">{countByCategory(cat)}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* 中间卡片列表 */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-2.5 bg-white border-b border-gray-100 shrink-0">
          <div className="relative flex-1 max-w-xs">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="搜索设定..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-300"
            />
          </div>
          <button
            onClick={startNew}
            className="flex items-center gap-1 px-3 py-1.5 bg-indigo-600 text-white text-xs font-medium rounded-lg hover:bg-indigo-700 transition-colors"
          >
            <Plus size={12} /> 新增设定
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-gray-300">
              <Globe size={36} className="mb-3" />
              <p className="text-sm">{searchQuery ? '没有匹配的设定' : '点击"新增设定"开始构建世界观'}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 xl:grid-cols-3 gap-3">
              {filtered.map(setting => (
                <div
                  key={setting.id}
                  className={`bg-white rounded-xl border p-4 group cursor-pointer transition-all hover:shadow-sm ${
                    editingId === setting.id ? 'border-indigo-300 ring-1 ring-indigo-200' : 'border-gray-100'
                  }`}
                  onClick={() => startEdit(setting)}
                >
                  <div className="flex items-start gap-2 mb-2">
                    <span className="text-lg">{CATEGORY_ICONS[setting.category]}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">{setting.title}</p>
                      <p className="text-xs text-gray-400">{WORLD_CATEGORIES[setting.category]}</p>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={e => { e.stopPropagation(); startEdit(setting); }}
                        className="p-1 text-gray-400 hover:text-indigo-600 rounded"
                      >
                        <Edit3 size={12} />
                      </button>
                      <button
                        onClick={e => { e.stopPropagation(); handleDelete(setting.id); }}
                        className="p-1 text-gray-400 hover:text-red-500 rounded"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                  {setting.content && (
                    <p className="text-xs text-gray-500 leading-relaxed line-clamp-3">{setting.content}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 右侧编辑面板 */}
      {(isNew || editingId !== null) && (
        <div className="w-80 shrink-0 bg-white border-l border-gray-100 flex flex-col">
          <div className="flex items-center px-4 py-3 border-b border-gray-100">
            <span className="text-sm font-semibold text-gray-800 flex-1">
              {isNew ? '新增设定' : '编辑设定'}
            </span>
            <button
              onClick={() => { setIsNew(false); setEditingId(null); }}
              className="p-1 text-gray-400 hover:text-gray-700 rounded"
            >
              <X size={15} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">分类</label>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map(([cat, label]) => (
                  <button
                    key={cat}
                    onClick={() => setForm(p => ({ ...p, category: cat }))}
                    className={`flex items-center gap-1 px-2 py-1 text-xs rounded-full border transition-colors ${
                      form.category === cat
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'border-gray-200 text-gray-600 hover:border-indigo-300'
                    }`}
                  >
                    {CATEGORY_ICONS[cat]} {label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">标题 *</label>
              <input
                type="text"
                value={form.title}
                onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                placeholder="设定标题"
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-300"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">详细内容</label>
              <textarea
                value={form.content}
                onChange={e => setForm(p => ({ ...p, content: e.target.value }))}
                placeholder="详细描述此设定..."
                rows={10}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-indigo-300"
              />
            </div>
          </div>
          <div className="p-4 border-t border-gray-100">
            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full flex items-center justify-center gap-2 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              {saving ? '保存中...' : <><Save size={14} /> 保存设定</>}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
