import { useState, useEffect } from 'react';
import { Sparkles, Wand2, GitBranch, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';

interface Props {
  novelId: number;
  chapterId?: number;
  currentContent?: string;
  selectedText?: string;
  onInsertContent: (content: string) => void;
}

const WRITE_INSTRUCTIONS = [
  {
    value: '详细描写', label: '详细描写', desc: '细腻刻画，画面感强',
    inputLabel: '写什么内容？',
    placeholder: '例如：主角第一次踏入废弃古城，感受到扑面而来的寒意与荒凉...',
  },
  {
    value: '加快节奏', label: '加快节奏', desc: '快速推进，减少描写',
    inputLabel: '推进到什么结果？',
    placeholder: '例如：战斗迅速结束，主角身负重伤勉强逃脱，情况危急...',
  },
  {
    value: '侧重对话', label: '侧重对话', desc: '以对话驱动情节',
    inputLabel: '谁和谁对话？聊什么？',
    placeholder: '例如：主角与老师的最后一次见面，老师透露了一个关键秘密...',
  },
  {
    value: '写内心独白', label: '内心独白', desc: '深入人物心理',
    inputLabel: '哪个角色？面对什么处境？',
    placeholder: '例如：主角收到分手信那一刻，内心的震惊、不解与痛苦交织...',
  },
  {
    value: '写场景氛围', label: '场景氛围', desc: '环境渲染与情绪铺垫',
    inputLabel: '什么场景？营造什么感觉？',
    placeholder: '例如：深夜废弃的码头，浓雾弥漫，营造出阴冷压抑的恐惧感...',
  },
];

const REFINE_INSTRUCTIONS = [
  { value: '更生动', label: '更生动' },
  { value: '更简洁', label: '更简洁' },
  { value: '更有画面感', label: '更有画面感' },
  { value: '转为古风', label: '古典风格' },
  { value: '加强情感', label: '加强情感' },
];

export default function AIAssistPanel({ novelId, chapterId, currentContent, selectedText, onInsertContent }: Props) {
  const [activeTab, setActiveTab] = useState<'write' | 'refine' | 'branch'>('write');
  const [writeInstruction, setWriteInstruction] = useState('详细描写');
  const [refineInstruction, setRefineInstruction] = useState('更生动');
  const [refineText, setRefineText] = useState('');
  const [extraPrompt, setExtraPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [branches, setBranches] = useState<Array<{ title: string; content: string }>>([]);
  const [expandedBranch, setExpandedBranch] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 编辑器选中文字时自动填入精修框
  useEffect(() => {
    if (selectedText?.trim()) {
      setRefineText(selectedText);
    }
  }, [selectedText]);

  const handleWrite = async () => {
    if (!chapterId) { setError('请先选择章节'); return; }
    setLoading(true); setError(null); setResult(null);
    try {
      const res = await fetch(`./api/novels/${novelId}/ai-write`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterId,
          instruction: writeInstruction,
          extraPrompt,
          currentContent,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '生成失败');
      setResult(data.content);
    } catch (e) {
      setError(e instanceof Error ? e.message : '生成失败');
    } finally {
      setLoading(false);
    }
  };

  const handleRefine = async () => {
    if (!refineText.trim()) { setError('请输入或从编辑器选中要精修的文字'); return; }
    if (!chapterId) { setError('请先选择章节'); return; }
    setLoading(true); setError(null); setResult(null);
    try {
      const res = await fetch(`./api/chapters/${chapterId}/ai-refine`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ selectedText: refineText, instruction: refineInstruction }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '精修失败');
      setResult(data.content);
    } catch (e) {
      setError(e instanceof Error ? e.message : '精修失败');
    } finally {
      setLoading(false);
    }
  };

  const handleBranch = async () => {
    if (!chapterId) { setError('请先选择章节'); return; }
    setLoading(true); setError(null); setBranches([]);
    try {
      const res = await fetch(`./api/novels/${novelId}/ai-branch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chapterId, currentContent, branchCount: 3 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '生成失败');
      setBranches(data.branches || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : '生成失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full text-sm">
      {/* 标签切换 — 横向可滚动，隐藏滚动条 */}
      <div
        className="flex border-b border-gray-100 overflow-x-auto shrink-0"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' } as React.CSSProperties}
      >
        {[
          { key: 'write' as const, icon: Sparkles, label: '续写' },
          { key: 'refine' as const, icon: Wand2, label: '精修' },
          { key: 'branch' as const, icon: GitBranch, label: '分支' },
        ].map(({ key, icon: Icon, label }) => (
          <button
            key={key}
            onClick={() => { setActiveTab(key); setResult(null); setError(null); setBranches([]); }}
            className={`flex shrink-0 items-center justify-center gap-1.5 px-6 py-2.5 text-xs font-semibold whitespace-nowrap transition-colors border-b-2 ${
              activeTab === key
                ? 'border-indigo-500 text-indigo-700 bg-indigo-50/60'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <Icon size={13} />
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* 续写 Tab */}
        {activeTab === 'write' && (
          <>
            <div>
              <p className="text-xs font-medium text-gray-600 mb-2">写作指令</p>
              <div className="grid grid-cols-1 gap-1.5">
                {WRITE_INSTRUCTIONS.map(inst => (
                  <button
                    key={inst.value}
                    onClick={() => setWriteInstruction(inst.value)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-left transition-colors ${
                      writeInstruction === inst.value
                        ? 'border-indigo-400 bg-indigo-50 text-indigo-700'
                        : 'border-gray-100 hover:border-gray-200 text-gray-700'
                    }`}
                  >
                    <span className="text-xs font-medium">{inst.label}</span>
                    <span className="text-xs text-gray-400">{inst.desc}</span>
                  </button>
                ))}
              </div>
            </div>
            {(() => {
              const inst = WRITE_INSTRUCTIONS.find(i => i.value === writeInstruction);
              return inst ? (
                <div>
                  <p className="text-xs font-medium text-gray-600 mb-1.5">{inst.inputLabel}</p>
                  <textarea
                    value={extraPrompt}
                    onChange={e => setExtraPrompt(e.target.value)}
                    placeholder={inst.placeholder}
                    rows={3}
                    className="w-full px-2.5 py-2 text-xs border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-indigo-300 leading-relaxed"
                  />
                </div>
              ) : null;
            })()}
            <button
              onClick={handleWrite}
              disabled={loading || !chapterId}
              className="w-full flex items-center justify-center gap-2 py-2 bg-indigo-600 text-white text-xs font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              {loading ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
              {loading ? '生成中...' : 'AI 续写'}
            </button>
          </>
        )}

        {/* 精修 Tab */}
        {activeTab === 'refine' && (
          <>
            <div>
              <p className="text-xs font-medium text-gray-600 mb-1.5">
                待精修文字
                <span className="text-gray-400 font-normal ml-1">（可直接输入，或在编辑器中选中后自动填入）</span>
              </p>
              <textarea
                value={refineText}
                onChange={e => setRefineText(e.target.value)}
                placeholder="在这里粘贴或输入要精修的文字..."
                rows={5}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-amber-300 leading-relaxed"
              />
            </div>
            <div>
              <p className="text-xs font-medium text-gray-600 mb-2">精修方向</p>
              <div className="flex flex-wrap gap-1.5">
                {REFINE_INSTRUCTIONS.map(inst => (
                  <button
                    key={inst.value}
                    onClick={() => setRefineInstruction(inst.value)}
                    className={`px-2.5 py-1 text-xs rounded-full border transition-colors ${
                      refineInstruction === inst.value
                        ? 'border-indigo-400 bg-indigo-50 text-indigo-700'
                        : 'border-gray-200 text-gray-600 hover:border-indigo-300'
                    }`}
                  >
                    {inst.label}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={handleRefine}
              disabled={loading || !refineText.trim()}
              className="w-full flex items-center justify-center gap-2 py-2 bg-amber-500 text-white text-xs font-medium rounded-lg hover:bg-amber-600 disabled:opacity-50 transition-colors"
            >
              {loading ? <Loader2 size={13} className="animate-spin" /> : <Wand2 size={13} />}
              {loading ? '精修中...' : 'AI 精修'}
            </button>
          </>
        )}

        {/* 分支 Tab */}
        {activeTab === 'branch' && (
          <>
            <p className="text-xs text-gray-500">基于当前章节内容，AI 将生成3种不同的情节发展方向供你选择。</p>
            <button
              onClick={handleBranch}
              disabled={loading || !chapterId}
              className="w-full flex items-center justify-center gap-2 py-2 bg-purple-600 text-white text-xs font-medium rounded-lg hover:bg-purple-700 disabled:opacity-50 transition-colors"
            >
              {loading ? <Loader2 size={13} className="animate-spin" /> : <GitBranch size={13} />}
              {loading ? '生成中...' : '生成情节分支'}
            </button>
            {branches.length > 0 && (
              <div className="space-y-2">
                {branches.map((branch, i) => (
                  <div key={i} className="border border-gray-200 rounded-lg overflow-hidden">
                    <button
                      onClick={() => setExpandedBranch(expandedBranch === i ? null : i)}
                      className="w-full flex items-center justify-between px-3 py-2 bg-gray-50 text-left"
                    >
                      <span className="text-xs font-medium text-gray-800 flex-1 truncate">{branch.title}</span>
                      {expandedBranch === i ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    </button>
                    {expandedBranch === i && (
                      <div className="p-3">
                        <p className="text-xs text-gray-600 leading-relaxed">{branch.content}</p>
                        <button
                          onClick={() => onInsertContent(branch.content)}
                          className="mt-2 px-2 py-1 text-xs bg-purple-600 text-white rounded hover:bg-purple-700 transition-colors"
                        >
                          使用此分支
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* 错误提示 */}
        {error && (
          <div className="p-2 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-xs text-red-600">{error}</p>
          </div>
        )}

        {/* 结果展示 */}
        {result && (
          <div className="border border-green-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 bg-green-50 border-b border-green-100">
              <span className="text-xs font-medium text-green-700">AI 生成结果</span>
              <button
                onClick={() => { onInsertContent(result); setResult(null); }}
                className="px-2 py-0.5 text-xs bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
              >
                插入编辑器
              </button>
            </div>
            <div className="p-3 max-h-48 overflow-y-auto">
              <p className="text-xs text-gray-700 leading-loose whitespace-pre-wrap">{result}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
