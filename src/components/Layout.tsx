import { BookOpen, Users, Globe, BarChart2, ChevronLeft, PenLine } from 'lucide-react';
import type { AppState } from '../types';

interface Props {
  appState: AppState;
  navigate: (state: Partial<AppState>) => void;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { page: 'editor' as const, icon: PenLine, label: '写作' },
  { page: 'characters' as const, icon: Users, label: '人物' },
  { page: 'world' as const, icon: Globe, label: '世界观' },
  { page: 'analytics' as const, icon: BarChart2, label: '分析' },
];

export default function Layout({ appState, navigate, children }: Props) {
  return (
    <div className="flex flex-col h-screen bg-gray-50 overflow-hidden">
      {/* 顶部导航栏 */}
      <header className="bg-white border-b border-gray-200 shrink-0 z-10">
        <div className="flex items-center h-11 px-2 gap-1 min-w-0">
          {/* 返回按钮 */}
          <button
            onClick={() => navigate({ page: 'home', novelId: undefined, chapterId: undefined, novel: undefined })}
            className="flex items-center gap-1 text-indigo-600 hover:text-indigo-800 transition-colors shrink-0"
          >
            <ChevronLeft size={15} />
            <BookOpen size={14} />
            <span className="text-xs font-bold text-indigo-600">墨稿</span>
          </button>

          <div className="h-3.5 w-px bg-gray-200 shrink-0 mx-1" />

          {appState.novel && (
            <span className="text-xs font-bold text-gray-700 truncate max-w-[5rem] shrink-0">
              {appState.novel.title}
            </span>
          )}

          {/* 导航标签 — 横向可滚动，隐藏滚动条 */}
          <nav
            className="flex items-center gap-0.5 overflow-x-auto flex-1 ml-1"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' } as React.CSSProperties}
          >
            {NAV_ITEMS.map(({ page, icon: Icon, label }) => (
              <button
                key={page}
                onClick={() => navigate({ page })}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  appState.page === page
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-gray-400 hover:text-gray-700 hover:bg-gray-100'
                }`}
              >
                <Icon size={13} />
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* 主内容区 */}
      <main className="flex-1 overflow-hidden">
        {children}
      </main>
    </div>
  );
}
