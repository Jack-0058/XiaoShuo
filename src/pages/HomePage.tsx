import { useState, useEffect } from 'react';
import { Plus, BookOpen, Search, Feather } from 'lucide-react';
import type { Novel } from '../types';
import { COVER_COLORS } from '../types';
import NovelCard from '../components/NovelCard';

interface Props {
  onOpenNovel: (novel: Novel, page?: 'editor' | 'characters' | 'world' | 'analytics') => void;
}

interface CreateForm {
  title: string;
  genre: string;
  description: string;
  cover_color: string;
  target_word_count: number;
  narrative_structure: string;
}

const GENRES = ['玄幻', '仙侠', '都市', '历史', '科幻', '武侠', '悬疑', '言情', '奇幻', '军事', '游戏', '其他'];
const STRUCTURES = ['', '英雄之旅', '三幕剧', '起承转合', '多视角叙事', '倒叙结构'];

export default function HomePage({ onOpenNovel }: Props) {
  const [novels, setNovels] = useState<Novel[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<CreateForm>({
    title: '',
    genre: '',
    description: '',
    cover_color: COVER_COLORS[0],
    target_word_count: 100000,
    narrative_structure: '',
  });

  const fetchNovels = async () => {
    try {
      const res = await fetch('./api/novels');
      const data = await res.json();
      setNovels(Array.isArray(data) ? data : []);
    } catch {
      setNovels([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchNovels(); }, []);

  const handleCreate = async () => {
    if (!form.title.trim()) return;
    setCreating(true);
    try {
      const res = await fetch('./api/novels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const novel = await res.json();
      setShowCreate(false);
      setForm({ title: '', genre: '', description: '', cover_color: COVER_COLORS[0], target_word_count: 100000, narrative_structure: '' });
      onOpenNovel(novel, 'editor');
    } catch {
      alert('创建失败，请重试');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定删除这部小说？此操作不可恢复。')) return;
    await fetch(`./api/novels/${id}`, { method: 'DELETE' });
    setNovels(prev => prev.filter(n => n.id !== id));
  };

  const filtered = novels.filter(n =>
    n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    n.genre?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/30 to-purple-50/20">
      {/* 顶部 Header */}
      <header className="sticky top-0 z-10 bg-white/80 backdrop-blur-sm border-b border-gray-200/60">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
              <Feather size={16} className="text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900">墨稿</h1>
              <p className="text-xs text-gray-400 -mt-0.5">长篇写作助手</p>
            </div>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition-colors shadow-sm"
          >
            <Plus size={15} />
            新建小说
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* 搜索栏 */}
        <div className="relative mb-6">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="搜索小说标题或类型..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full max-w-xs pl-9 pr-3 py-2 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-300"
          />
        </div>

        {/* 小说列表 */}
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div className="w-8 h-8 border-2 border-indigo-300 border-t-indigo-600 rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-gray-400">
            <BookOpen size={48} className="mb-4 opacity-30" />
            <p className="text-lg font-medium">
              {searchQuery ? '没有找到匹配的小说' : '还没有小说，开始创作吧'}
            </p>
            {!searchQuery && (
              <button
                onClick={() => setShowCreate(true)}
                className="mt-4 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors"
              >
                创建第一部小说
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {filtered.map(novel => (
              <NovelCard
                key={novel.id}
                novel={novel}
                onOpen={(page) => onOpenNovel(novel, page)}
                onDelete={() => handleDelete(novel.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* 创建小说弹窗 */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-gray-100 shrink-0 flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-gray-900">创建新小说</h2>
                <p className="text-sm text-gray-500 mt-1">填写基本信息，之后可以随时修改</p>
              </div>
              <button
                onClick={() => setShowCreate(false)}
                className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                ✕
              </button>
            </div>
            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              {/* 标题 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">小说标题 <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  value={form.title}
                  onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                  placeholder="请输入小说标题"
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  autoFocus
                />
              </div>

              {/* 类型 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">小说类型</label>
                <div className="flex flex-wrap gap-2">
                  {GENRES.map(g => (
                    <button
                      key={g}
                      onClick={() => setForm(p => ({ ...p, genre: p.genre === g ? '' : g }))}
                      className={`px-3 py-1 text-xs rounded-full border transition-colors ${
                        form.genre === g
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'border-gray-200 text-gray-600 hover:border-indigo-300'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              {/* 简介 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">故事简介</label>
                <textarea
                  value={form.description}
                  onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                  placeholder="简单描述故事背景和核心矛盾..."
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-300"
                />
              </div>

              {/* 叙事结构 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">叙事结构模板</label>
                <select
                  value={form.narrative_structure}
                  onChange={e => setForm(p => ({ ...p, narrative_structure: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                >
                  {STRUCTURES.map(s => <option key={s} value={s}>{s || '不使用模板'}</option>)}
                </select>
              </div>

              {/* 目标字数 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  目标字数：<span className="text-indigo-600 font-semibold">{(form.target_word_count / 10000).toFixed(0)} 万字</span>
                </label>
                <input
                  type="range"
                  min={10000} max={5000000} step={10000}
                  value={form.target_word_count}
                  onChange={e => setForm(p => ({ ...p, target_word_count: Number(e.target.value) }))}
                  className="w-full accent-indigo-600"
                />
                <div className="flex justify-between text-xs text-gray-400 mt-0.5">
                  <span>1万</span><span>50万</span><span>100万</span><span>200万</span><span>500万</span>
                </div>
              </div>

              {/* 封面颜色 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">封面颜色</label>
                <div className="flex flex-wrap gap-2">
                  {COVER_COLORS.map(color => (
                    <button
                      key={color}
                      onClick={() => setForm(p => ({ ...p, cover_color: color }))}
                      className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 ${
                        form.cover_color === color ? 'border-gray-800 scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-gray-100 flex justify-end gap-2 shrink-0">
              <button
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleCreate}
                disabled={!form.title.trim() || creating}
                className="px-5 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {creating ? '创建中...' : '开始写作'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
