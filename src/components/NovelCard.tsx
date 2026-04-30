import { BookOpen, Trash2, Users, Globe, BarChart2 } from 'lucide-react';
import type { Novel } from '../types';

interface Props {
  novel: Novel;
  onOpen: (page?: 'editor' | 'characters' | 'world' | 'analytics') => void;
  onDelete: () => void;
}

const STATUS_LABELS: Record<Novel['status'], string> = {
  draft: '构思中',
  writing: '写作中',
  done: '已完成',
};

export default function NovelCard({ novel, onOpen, onDelete }: Props) {
  const progress = novel.target_word_count > 0
    ? Math.min(100, Math.round((novel.word_count / novel.target_word_count) * 100))
    : 0;

  return (
    <div className="group bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-md transition-shadow">
      {/* 封面色块 */}
      <div
        className="h-24 relative cursor-pointer"
        style={{ backgroundColor: novel.cover_color }}
        onClick={() => onOpen()}
      >
        <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-black/20" />
        <div className="absolute bottom-3 left-3 text-white">
          <BookOpen size={20} className="drop-shadow" />
        </div>
        <div className="absolute top-3 right-3">
          <span className="text-xs px-2 py-0.5 rounded-full bg-white/20 text-white font-medium">
            {STATUS_LABELS[novel.status]}
          </span>
        </div>
      </div>

      {/* 内容区 */}
      <div className="p-3">
        <h3
          className="font-semibold text-gray-900 text-sm leading-tight cursor-pointer hover:text-indigo-600 transition-colors truncate"
          onClick={() => onOpen()}
        >
          {novel.title}
        </h3>
        {novel.genre && (
          <p className="text-xs text-gray-400 mt-0.5">{novel.genre}</p>
        )}
        {novel.description && (
          <p className="text-xs text-gray-500 mt-1 line-clamp-2">{novel.description}</p>
        )}

        {/* 字数进度 */}
        <div className="mt-2">
          <div className="flex justify-between items-center mb-1">
            <span className="text-xs text-gray-500">{(novel.word_count || 0).toLocaleString()} 字</span>
            <span className="text-xs text-gray-400">{progress}%</span>
          </div>
          <div className="h-1 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${progress}%`, backgroundColor: novel.cover_color }}
            />
          </div>
        </div>

        {/* 快捷操作 */}
        <div className="flex items-center justify-between mt-3 pt-2 border-t border-gray-100">
          <div className="flex gap-1">
            {[
              { icon: Users, page: 'characters' as const, tip: '人物' },
              { icon: Globe, page: 'world' as const, tip: '世界观' },
              { icon: BarChart2, page: 'analytics' as const, tip: '分析' },
            ].map(({ icon: Icon, page, tip }) => (
              <button
                key={page}
                title={tip}
                onClick={() => onOpen(page)}
                className="p-1 text-gray-400 hover:text-indigo-500 hover:bg-indigo-50 rounded transition-colors"
              >
                <Icon size={13} />
              </button>
            ))}
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="p-1 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded transition-colors opacity-0 group-hover:opacity-100"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
