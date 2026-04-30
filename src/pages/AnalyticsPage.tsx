import { useState, useEffect } from 'react';
import { BarChart2, Download, TrendingUp, Users, Globe, BookOpen, FileText, Loader2 } from 'lucide-react';

interface Props {
  novelId: number;
}

interface AnalyticsData {
  novel: Record<string, unknown>;
  stats: {
    totalWordCount: number;
    targetWordCount: number;
    chapterCount: number;
    doneChapters: number;
    draftChapters: number;
    outlineChapters: number;
    characterCount: number;
    worldCount: number;
    memoryCount: number;
    completionRate: number;
  };
  chapterWordCounts: Array<{ id: number; title: string; wordCount: number; status: string }>;
}

const STATUS_COLORS: Record<string, string> = {
  done: '#22c55e',
  draft: '#f59e0b',
  outline: '#d1d5db',
};

export default function AnalyticsPage({ novelId }: Props) {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<'txt' | 'md' | null>(null);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const res = await fetch(`./api/novels/${novelId}/analytics`);
      const json = await res.json();
      setData(json);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAnalytics(); }, [novelId]);

  const handleExport = async (format: 'txt' | 'md') => {
    setExporting(format);
    try {
      const res = await fetch(`./api/novels/${novelId}/export?format=${format}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const cd = res.headers.get('Content-Disposition') || '';
      const match = cd.match(/filename\*=UTF-8''(.+)/);
      a.download = match ? decodeURIComponent(match[1]) : `novel.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert('导出失败');
    } finally {
      setExporting(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 size={24} className="animate-spin text-indigo-400" />
      </div>
    );
  }

  if (!data) return null;

  const { stats, chapterWordCounts } = data;
  const maxWordCount = Math.max(...chapterWordCounts.map(c => c.wordCount), 1);

  return (
    <div className="h-full overflow-y-auto bg-gray-50">
      <div className="max-w-5xl mx-auto p-6 space-y-6">
        {/* 标题 */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-900">数据分析</h2>
            <p className="text-sm text-gray-500 mt-0.5">实时统计你的创作进度</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => handleExport('txt')}
              disabled={exporting !== null}
              className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 text-gray-700 text-sm rounded-lg hover:border-indigo-300 hover:text-indigo-700 transition-colors disabled:opacity-50"
            >
              {exporting === 'txt' ? <Loader2 size={13} className="animate-spin" /> : <FileText size={13} />}
              导出 TXT
            </button>
            <button
              onClick={() => handleExport('md')}
              disabled={exporting !== null}
              className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50"
            >
              {exporting === 'md' ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
              导出 Markdown
            </button>
          </div>
        </div>

        {/* 统计卡片 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            {
              icon: BookOpen, color: '#6366f1',
              label: '总字数', value: `${(stats.totalWordCount || 0).toLocaleString()}`,
              sub: `目标 ${((stats.targetWordCount || 0) / 10000).toFixed(0)} 万字`,
            },
            {
              icon: TrendingUp, color: '#22c55e',
              label: '完成度', value: `${stats.completionRate}%`,
              sub: `${stats.doneChapters} 章已完成`,
            },
            {
              icon: Users, color: '#f59e0b',
              label: '人物数量', value: `${stats.characterCount}`,
              sub: `${stats.worldCount} 条世界设定`,
            },
            {
              icon: BarChart2, color: '#06b6d4',
              label: '总章节', value: `${stats.chapterCount}`,
              sub: `${stats.memoryCount} 个记忆摘要`,
            },
          ].map(({ icon: Icon, color, label, value, sub }) => (
            <div key={label} className="bg-white rounded-xl border border-gray-100 p-4">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${color}15` }}>
                  <Icon size={16} style={{ color }} />
                </div>
                <span className="text-xs font-medium text-gray-500">{label}</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{value}</p>
              <p className="text-xs text-gray-400 mt-1">{sub}</p>
            </div>
          ))}
        </div>

        {/* 写作进度 */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">写作进度</h3>
          <div className="flex items-center gap-3 mb-4">
            <div className="flex-1 h-3 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${stats.completionRate}%`, backgroundColor: '#6366f1' }}
              />
            </div>
            <span className="text-sm font-bold text-indigo-600">{stats.completionRate}%</span>
          </div>
          <div className="flex gap-4 flex-wrap">
            {[
              { label: '已完成', count: stats.doneChapters, color: '#22c55e' },
              { label: '草稿', count: stats.draftChapters, color: '#f59e0b' },
              { label: '大纲', count: stats.outlineChapters, color: '#d1d5db' },
            ].map(({ label, count, color }) => (
              <div key={label} className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
                <span className="text-xs text-gray-600">{label} {count} 章</span>
              </div>
            ))}
          </div>
        </div>

        {/* 章节字数分布图 */}
        {chapterWordCounts.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-100 p-5">
            <h3 className="text-sm font-semibold text-gray-700 mb-4">各章节字数分布</h3>
            <div className="overflow-x-auto">
              <div className="flex items-end gap-1.5 min-w-max pb-6" style={{ height: '160px' }}>
                {chapterWordCounts.map(ch => {
                  const barH = Math.max(4, (ch.wordCount / maxWordCount) * 120);
                  return (
                    <div key={ch.id} className="group flex flex-col items-center" style={{ width: '28px' }}>
                      <div className="relative w-full">
                        <div
                          className="w-full rounded-t transition-all group-hover:opacity-80"
                          style={{
                            height: `${barH}px`,
                            backgroundColor: STATUS_COLORS[ch.status] || '#d1d5db',
                          }}
                          title={`${ch.title}: ${ch.wordCount} 字`}
                        />
                        {/* 悬停提示 */}
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block z-10">
                          <div className="bg-gray-800 text-white text-xs px-2 py-1 rounded whitespace-nowrap">
                            {ch.wordCount.toLocaleString()}字
                          </div>
                        </div>
                      </div>
                      <span className="text-gray-400 mt-1 truncate text-center" style={{ fontSize: '9px', writingMode: 'vertical-rl', height: '40px' }}>
                        {ch.title.slice(0, 6)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="flex items-center gap-4 mt-2 flex-wrap">
              {[
                { label: '已完成', color: STATUS_COLORS.done },
                { label: '草稿', color: STATUS_COLORS.draft },
                { label: '大纲', color: STATUS_COLORS.outline },
              ].map(({ label, color }) => (
                <div key={label} className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: color }} />
                  <span className="text-xs text-gray-500">{label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 导出区 */}
        <div className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-xl border border-indigo-100 p-5">
          <div className="flex items-center gap-3 mb-3">
            <Globe size={18} className="text-indigo-600" />
            <div>
              <h3 className="text-sm font-semibold text-gray-900">导出小说</h3>
              <p className="text-xs text-gray-500">将你的故事导出为标准文档格式</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => handleExport('txt')}
              disabled={exporting !== null}
              className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 text-gray-700 text-sm rounded-lg hover:border-indigo-300 hover:text-indigo-700 transition-colors disabled:opacity-50 shadow-sm"
            >
              {exporting === 'txt' ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
              <span>导出为 TXT</span>
              <span className="text-xs text-gray-400">（纯文本）</span>
            </button>
            <button
              onClick={() => handleExport('md')}
              disabled={exporting !== null}
              className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 shadow-sm"
            >
              {exporting === 'md' ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              <span>导出为 Markdown</span>
              <span className="text-xs text-indigo-200">（带结构）</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
