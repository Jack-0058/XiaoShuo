import { useState, useEffect } from 'react';
import { Brain, Loader2, RefreshCw, ChevronDown, ChevronUp, Clock } from 'lucide-react';
import type { ChapterMemory } from '../types';

interface Props {
  novelId: number;
  chapterId?: number;
}

export default function MemoryPanel({ novelId, chapterId }: Props) {
  const [currentMemory, setCurrentMemory] = useState<ChapterMemory | null>(null);
  const [recentMemories, setRecentMemories] = useState<ChapterMemory[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(null);

  const fetchMemories = async () => {
    setLoading(true);
    try {
      const [curRes, recentRes] = await Promise.all([
        chapterId ? fetch(`./api/chapters/${chapterId}/memory`) : Promise.resolve(null),
        fetch(`./api/novels/${novelId}/memories?limit=5`),
      ]);
      if (curRes) {
        const cur = await curRes.json();
        setCurrentMemory(cur);
      } else {
        setCurrentMemory(null);
      }
      const recent = await recentRes.json();
      setRecentMemories(Array.isArray(recent) ? recent : []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchMemories(); }, [novelId, chapterId]);

  const handleGenerate = async () => {
    if (!chapterId) return;
    setGenerating(true);
    try {
      const res = await fetch(`./api/chapters/${chapterId}/memory/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || '生成失败');
        return;
      }
      setCurrentMemory(data);
      await fetchMemories();
    } catch {
      alert('生成失败');
    } finally {
      setGenerating(false);
    }
  };

  const parseJson = (s: string): string[] => {
    try { return JSON.parse(s) || []; } catch { return []; }
  };

  return (
    <div className="flex flex-col h-full text-sm">
      <div className="flex items-center gap-2 px-3 py-2.5 border-b border-gray-100">
        <Brain size={14} className="text-purple-500" />
        <span className="text-xs font-semibold text-gray-700">记忆池</span>
        <button
          onClick={fetchMemories}
          className="ml-auto p-1 text-gray-400 hover:text-gray-700 transition-colors"
          title="刷新"
        >
          <RefreshCw size={12} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 size={20} className="animate-spin text-purple-400" />
          </div>
        ) : (
          <>
            {/* 当前章节记忆 */}
            {chapterId && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-medium text-gray-600">当前章节摘要</p>
                  <button
                    onClick={handleGenerate}
                    disabled={generating}
                    className="flex items-center gap-1 px-2 py-0.5 text-xs bg-purple-600 text-white rounded hover:bg-purple-700 disabled:opacity-50 transition-colors"
                  >
                    {generating ? <Loader2 size={10} className="animate-spin" /> : <Brain size={10} />}
                    {generating ? '生成中' : 'AI 生成'}
                  </button>
                </div>

                {currentMemory ? (
                  <div className="bg-purple-50 border border-purple-100 rounded-lg p-3 space-y-2">
                    {currentMemory.summary && (
                      <p className="text-xs text-gray-700 leading-relaxed">{currentMemory.summary}</p>
                    )}

                    {parseJson(currentMemory.key_events).length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-purple-700 mb-1">关键事件</p>
                        <ul className="space-y-0.5">
                          {parseJson(currentMemory.key_events).map((e, i) => (
                            <li key={i} className="text-xs text-gray-600 flex items-start gap-1">
                              <span className="text-purple-400 shrink-0">•</span>{e}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {parseJson(currentMemory.foreshadowing).filter(Boolean).length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-amber-600 mb-1">伏笔</p>
                        <ul className="space-y-0.5">
                          {parseJson(currentMemory.foreshadowing).filter(Boolean).map((f, i) => (
                            <li key={i} className="text-xs text-amber-700 flex items-start gap-1">
                              <span className="shrink-0">↪</span>{f}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {parseJson(currentMemory.character_states).length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-blue-600 mb-1">人物状态</p>
                        <ul className="space-y-0.5">
                          {parseJson(currentMemory.character_states).map((s, i) => (
                            <li key={i} className="text-xs text-gray-600 flex items-start gap-1">
                              <span className="text-blue-400 shrink-0">•</span>{s}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-3 bg-gray-50 border border-gray-100 rounded-lg">
                    <p className="text-xs text-gray-400 text-center">
                      {chapterId ? '点击 "AI 生成" 为本章创建摘要' : '请先选择章节'}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* 历史章节记忆 */}
            {recentMemories.length > 0 && (
              <div>
                <div className="flex items-center gap-1 mb-2">
                  <Clock size={11} className="text-gray-400" />
                  <p className="text-xs font-medium text-gray-600">最近章节记忆</p>
                </div>
                <div className="space-y-1.5">
                  {recentMemories.filter(m => m.chapter_id !== chapterId).map((mem, i) => (
                    <div key={mem.id} className="border border-gray-100 rounded-lg overflow-hidden">
                      <button
                        onClick={() => setExpanded(expanded === i ? null : i)}
                        className="w-full flex items-center gap-2 px-3 py-2 bg-gray-50 hover:bg-gray-100 text-left transition-colors"
                      >
                        <span className="text-xs text-gray-700 flex-1 truncate">{mem.chapter_title || `章节 ${mem.chapter_id}`}</span>
                        {expanded === i ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                      </button>
                      {expanded === i && (
                        <div className="px-3 py-2">
                          <p className="text-xs text-gray-600 leading-relaxed">{mem.summary || '暂无摘要'}</p>
                          {parseJson(mem.foreshadowing).filter(Boolean).length > 0 && (
                            <div className="mt-1.5">
                              <p className="text-xs text-amber-600 font-medium mb-0.5">伏笔</p>
                              {parseJson(mem.foreshadowing).filter(Boolean).map((f, j) => (
                                <p key={j} className="text-xs text-amber-700">↪ {f}</p>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!chapterId && recentMemories.length === 0 && (
              <div className="flex flex-col items-center justify-center py-8 text-gray-300">
                <Brain size={28} className="mb-2" />
                <p className="text-xs">选择章节后查看记忆</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
