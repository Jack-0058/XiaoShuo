import { useState, useEffect, useRef, useCallback } from 'react';
import { Save, PanelRight, ChevronRight, History, Loader2, CheckCircle, Clock, Layers, PenLine, Sparkles } from 'lucide-react';
import type { Chapter, ContentVersion } from '../types';
import { CHAPTER_STATUS } from '../types';
import OutlineTree from '../components/OutlineTree';
import MarkdownEditor from '../components/MarkdownEditor';
import AIAssistPanel from '../components/AIAssistPanel';
import MemoryPanel from '../components/MemoryPanel';

interface Props {
  novelId: number;
  novelTitle?: string;
  chapterId?: number;
  onSelectChapter: (id: number) => void;
}

type RightTab = 'ai' | 'memory' | 'versions';
type MobileTab = 'outline' | 'editor' | 'ai';

export default function EditorPage({ novelId, novelTitle, chapterId, onSelectChapter }: Props) {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [selectedChapter, setSelectedChapter] = useState<Chapter | null>(null);
  const [content, setContent] = useState('');
  const [summary, setSummary] = useState('');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [rightTab, setRightTab] = useState<RightTab>('ai');
  const [showRight, setShowRight] = useState(true);
  const [mobileTab, setMobileTab] = useState<MobileTab>('editor');
  const [selectedText, setSelectedText] = useState('');
  const [versions, setVersions] = useState<ContentVersion[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentRef = useRef(content);
  contentRef.current = content;

  const fetchChapters = async () => {
    const res = await fetch(`./api/novels/${novelId}/chapters`);
    const data = await res.json();
    setChapters(Array.isArray(data) ? data : []);
  };

  useEffect(() => { fetchChapters(); }, [novelId]);

  useEffect(() => {
    if (chapterId) {
      const ch = chapters.find(c => c.id === chapterId);
      if (ch) {
        setSelectedChapter(ch);
        setContent(ch.content || '');
        setSummary(ch.summary || '');
      }
    } else {
      setSelectedChapter(null);
      setContent('');
      setSummary('');
    }
  }, [chapterId, chapters]);

  const saveContent = useCallback(async (chId: number, text: string, sum?: string) => {
    setSaveStatus('saving');
    try {
      const body: Record<string, unknown> = { content: text };
      if (sum !== undefined) body.summary = sum;
      await fetch(`./api/chapters/${chId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      setSaveStatus('saved');
      setChapters(prev => prev.map(c => c.id === chId ? { ...c, content: text, summary: sum ?? c.summary } : c));
      setTimeout(() => setSaveStatus('idle'), 2000);
    } catch {
      setSaveStatus('error');
    }
  }, []);

  const handleContentChange = (newContent: string) => {
    setContent(newContent);
    if (!selectedChapter) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    setSaveStatus('idle');
    saveTimerRef.current = setTimeout(() => {
      saveContent(selectedChapter.id, newContent);
    }, 2000);
  };

  const handleSummarySave = () => {
    if (!selectedChapter) return;
    saveContent(selectedChapter.id, contentRef.current, summary);
  };

  const handleManualSave = () => {
    if (!selectedChapter) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveContent(selectedChapter.id, contentRef.current, summary);
  };

  const handleSaveVersion = async () => {
    if (!selectedChapter) return;
    await fetch(`./api/chapters/${selectedChapter.id}/versions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version_note: `手动保存 ${new Date().toLocaleString()}` }),
    });
    if (rightTab === 'versions') fetchVersions();
  };

  const fetchVersions = async () => {
    if (!selectedChapter) return;
    setLoadingVersions(true);
    const res = await fetch(`./api/chapters/${selectedChapter.id}/versions`);
    const data = await res.json();
    setVersions(Array.isArray(data) ? data : []);
    setLoadingVersions(false);
  };

  const handleRestoreVersion = async (versionId: number) => {
    if (!selectedChapter) return;
    if (!confirm('确定恢复到此版本？当前内容将被覆盖（建议先保存当前版本）。')) return;
    const res = await fetch(`./api/chapters/${selectedChapter.id}/versions/${versionId}/content`);
    const data = await res.json();
    if (data.content !== undefined) {
      setContent(data.content);
      saveContent(selectedChapter.id, data.content);
    }
  };

  useEffect(() => {
    if (rightTab === 'versions' && selectedChapter) fetchVersions();
  }, [rightTab, selectedChapter]);

  const handleAddChapter = async (type: Chapter['type'], parentId?: number) => {
    const title = type === 'volume' ? '新建卷' : type === 'chapter' ? '新建章' : '新建节';
    const res = await fetch(`./api/novels/${novelId}/chapters`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, title, parent_id: parentId ?? null }),
    });
    const ch = await res.json();
    await fetchChapters();
    onSelectChapter(ch.id);
  };

  const handleDeleteChapter = async (id: number) => {
    if (!confirm('确定删除此章节？相关内容将永久删除。')) return;
    await fetch(`./api/chapters/${id}`, { method: 'DELETE' });
    await fetchChapters();
    if (id === chapterId) onSelectChapter(0);
  };

  const handleReorder = async (items: { id: number; order_index: number; parent_id: number | null }[]) => {
    await fetch('./api/chapters/reorder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
    await fetchChapters();
  };

  const handleStatusChange = async (status: Chapter['status']) => {
    if (!selectedChapter) return;
    await fetch(`./api/chapters/${selectedChapter.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    setSelectedChapter(prev => prev ? { ...prev, status } : prev);
    setChapters(prev => prev.map(c => c.id === selectedChapter.id ? { ...c, status } : c));
  };

  const handleInsertContent = (text: string) => {
    const insert = (window as typeof window & { insertToEditor?: (t: string) => void }).insertToEditor;
    if (insert) {
      insert(text);
    } else {
      setContent(prev => prev + '\n\n' + text);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden bg-gray-50">
    <div className="flex flex-1 overflow-hidden">
      {/* 左侧大纲 — 桌面端固定显示，移动端按 tab 切换 */}
      <div className={`${mobileTab === 'outline' ? 'flex' : 'hidden'} sm:flex flex-col w-full sm:w-56 shrink-0 bg-white border-r border-gray-100 overflow-hidden`}>
        {/* 书名展示 */}
        {novelTitle && (
          <div className="px-3 py-2.5 bg-gradient-to-r from-indigo-50 to-purple-50 border-b border-indigo-100 shrink-0">
            <p className="text-xs font-bold text-indigo-700 truncate leading-tight">📖 {novelTitle}</p>
          </div>
        )}
        <OutlineTree
          chapters={chapters}
          selectedId={chapterId}
          onSelect={(ch) => { onSelectChapter(ch.id); setMobileTab('editor'); }}
          onAdd={handleAddChapter}
          onDelete={handleDeleteChapter}
          onReorder={handleReorder}
        />
      </div>

      {/* 中间编辑区 — 桌面端固定显示，移动端按 tab 切换 */}
      <div className={`${mobileTab === 'editor' ? 'flex' : 'hidden'} sm:flex flex-1 flex-col overflow-hidden`}>
        {/* 章节信息栏 */}
        {selectedChapter ? (
          <div className="flex items-center gap-2 px-4 py-2 bg-white border-b border-gray-100 shrink-0">
            {/* 面包屑 */}
            <div className="flex items-center gap-1 text-xs text-gray-400 min-w-0 flex-1">
              {(() => {
                const path: Chapter[] = [];
                let current: Chapter | undefined = selectedChapter;
                while (current) {
                  path.unshift(current);
                  current = chapters.find(c => c.id === current!.parent_id);
                }
                return path.map((ch, i) => (
                  <span key={ch.id} className="flex items-center gap-1 min-w-0">
                    {i > 0 && <ChevronRight size={10} />}
                    <span className="truncate max-w-24">{ch.title}</span>
                  </span>
                ));
              })()}
            </div>

            {/* 状态切换 */}
            <select
              value={selectedChapter.status}
              onChange={e => handleStatusChange(e.target.value as Chapter['status'])}
              className="text-xs px-2 py-1 border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-300"
              style={{ color: CHAPTER_STATUS[selectedChapter.status].color }}
            >
              {Object.entries(CHAPTER_STATUS).map(([val, { label }]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>

            {/* 保存状态 */}
            <div className="flex items-center gap-1.5">
              {saveStatus === 'saving' && <Loader2 size={13} className="animate-spin text-gray-400" />}
              {saveStatus === 'saved' && <CheckCircle size={13} className="text-green-500" />}
              {saveStatus === 'error' && <span className="text-xs text-red-500">保存失败</span>}
              {saveStatus === 'idle' && <Clock size={13} className="text-gray-300" />}
            </div>

            <button
              onClick={handleSaveVersion}
              title="保存为版本"
              className="p-1 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors"
            >
              <History size={14} />
            </button>

            <button
              onClick={handleManualSave}
              className="flex items-center gap-1.5 px-2.5 py-1 bg-indigo-600 text-white text-xs font-medium rounded-md hover:bg-indigo-700 transition-colors"
            >
              <Save size={12} /> 保存
            </button>

            <button
              onClick={() => setShowRight(!showRight)}
              className={`hidden sm:flex p-1 rounded transition-colors ${showRight ? 'text-indigo-600 bg-indigo-50' : 'text-gray-400 hover:text-gray-700'}`}
            >
              <PanelRight size={14} />
            </button>
          </div>
        ) : (
          <div className="flex items-center px-4 py-2 bg-white border-b border-gray-100 shrink-0">
            <span className="text-xs text-gray-400">请选择章节开始写作</span>
          </div>
        )}

        {/* 章节梗概 */}
        {selectedChapter && (
          <div className="px-4 py-2 bg-amber-50 border-b border-amber-100 shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs text-amber-600 font-medium shrink-0">章节梗概</span>
              <input
                type="text"
                value={summary}
                onChange={e => setSummary(e.target.value)}
                onBlur={handleSummarySave}
                placeholder="输入本章大纲/梗概，作为 AI 续写指令..."
                className="flex-1 text-xs text-amber-800 bg-transparent focus:outline-none placeholder-amber-300"
              />
            </div>
          </div>
        )}

        {/* 编辑器 */}
        <div className="flex-1 overflow-hidden">
          {selectedChapter ? (
            <MarkdownEditor
              value={content}
              onChange={handleContentChange}
              placeholder={`开始写作《${selectedChapter.title}》...\n\n支持 Markdown：# 标题  **粗体**  *斜体*  > 引用`}
              onSelectionChange={setSelectedText}
            />
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-gray-300">
              <div className="text-6xl mb-4">📖</div>
              <p className="text-sm">从左侧选择章节，或新建章节开始写作</p>
            </div>
          )}
        </div>
      </div>

      {/* 右侧面板 — 桌面端按 showRight 控制，移动端按 mobileTab 切换 */}
      {(showRight || mobileTab === 'ai') && (
        <div className={`${mobileTab === 'ai' ? 'flex' : 'hidden'} sm:flex flex-col w-full sm:w-72 shrink-0 bg-white border-l border-gray-100 overflow-hidden`}>
          {/* 标签 */}
          <div className="flex border-b border-gray-100">
            {[
              { key: 'ai' as const, label: 'AI 助手' },
              { key: 'memory' as const, label: '记忆池' },
              { key: 'versions' as const, label: '版本' },
            ].map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setRightTab(key)}
                className={`flex-1 py-2.5 text-xs font-medium transition-colors border-b-2 ${
                  rightTab === key
                    ? 'border-indigo-500 text-indigo-700'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-hidden">
            {rightTab === 'ai' && (
              <AIAssistPanel
                novelId={novelId}
                chapterId={selectedChapter?.id}
                currentContent={content}
                selectedText={selectedText}
                onInsertContent={handleInsertContent}
              />
            )}
            {rightTab === 'memory' && (
              <MemoryPanel
                novelId={novelId}
                chapterId={selectedChapter?.id}
              />
            )}
            {rightTab === 'versions' && (
              <div className="flex flex-col h-full">
                <div className="p-3 border-b border-gray-100 flex items-center justify-between">
                  <span className="text-xs font-medium text-gray-600">历史版本</span>
                  <button
                    onClick={handleSaveVersion}
                    className="text-xs px-2 py-1 bg-indigo-600 text-white rounded hover:bg-indigo-700 transition-colors"
                  >
                    保存当前
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-3">
                  {loadingVersions ? (
                    <div className="flex justify-center py-6">
                      <Loader2 size={16} className="animate-spin text-gray-400" />
                    </div>
                  ) : versions.length === 0 ? (
                    <p className="text-xs text-gray-400 text-center py-6">暂无版本记录</p>
                  ) : (
                    <div className="space-y-2">
                      {versions.map(v => (
                        <div key={v.id} className="border border-gray-100 rounded-lg p-2.5">
                          <p className="text-xs text-gray-600 truncate">{v.version_note || '版本记录'}</p>
                          <div className="flex items-center justify-between mt-1.5">
                            <span className="text-xs text-gray-400">
                              {new Date(v.created_at).toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                              {v.word_count > 0 && ` · ${v.word_count}字`}
                            </span>
                            <button
                              onClick={() => handleRestoreVersion(v.id)}
                              className="text-xs text-indigo-600 hover:text-indigo-800 transition-colors"
                            >
                              恢复
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>

    {/* 移动端底部导航栏 */}
    <nav
      className="flex sm:hidden bg-white border-t border-gray-200 shrink-0"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      {[
        { tab: 'outline' as const, icon: Layers, label: '大纲' },
        { tab: 'editor' as const, icon: PenLine, label: '写作' },
        { tab: 'ai' as const, icon: Sparkles, label: 'AI助手' },
      ].map(({ tab, icon: Icon, label }) => (
        <button
          key={tab}
          onClick={() => setMobileTab(tab)}
          className={`flex-1 flex flex-col items-center justify-center py-2.5 gap-0.5 transition-colors ${
            mobileTab === tab
              ? 'text-indigo-600 bg-indigo-50/60'
              : 'text-gray-400 hover:text-gray-600'
          }`}
        >
          <Icon size={18} />
          <span className="text-xs font-medium">{label}</span>
        </button>
      ))}
    </nav>
  </div>
  );
}
