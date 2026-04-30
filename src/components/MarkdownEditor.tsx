import { useState, useRef, useCallback, useEffect } from 'react';
import { Eye, Edit3, Copy, Check } from 'lucide-react';

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  onSelectionChange?: (selected: string) => void;
}

function renderMarkdown(text: string): string {
  let html = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // 标题
  html = html.replace(/^#{6}\s+(.+)$/gm, '<h6 class="text-sm font-bold mt-3 mb-1 text-gray-700">$1</h6>');
  html = html.replace(/^#{5}\s+(.+)$/gm, '<h5 class="text-sm font-bold mt-3 mb-1 text-gray-700">$1</h5>');
  html = html.replace(/^#{4}\s+(.+)$/gm, '<h4 class="text-base font-bold mt-4 mb-2 text-gray-800">$1</h4>');
  html = html.replace(/^#{3}\s+(.+)$/gm, '<h3 class="text-lg font-bold mt-4 mb-2 text-gray-800">$1</h3>');
  html = html.replace(/^#{2}\s+(.+)$/gm, '<h2 class="text-xl font-bold mt-5 mb-2 text-gray-900 border-b border-gray-200 pb-1">$1</h2>');
  html = html.replace(/^#{1}\s+(.+)$/gm, '<h1 class="text-2xl font-bold mt-6 mb-3 text-gray-900">$1</h1>');

  // 引用
  html = html.replace(/^&gt;\s+(.+)$/gm, '<blockquote class="border-l-3 border-indigo-300 pl-4 text-gray-600 italic my-2">$1</blockquote>');

  // 粗斜体
  html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  // 粗体
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong class="font-bold text-gray-900">$1</strong>');
  // 斜体
  html = html.replace(/\*(.+?)\*/g, '<em class="italic">$1</em>');
  // 删除线
  html = html.replace(/~~(.+?)~~/g, '<del class="line-through text-gray-400">$1</del>');
  // 行内代码
  html = html.replace(/`(.+?)`/g, '<code class="bg-gray-100 px-1 rounded text-sm font-mono text-indigo-700">$1</code>');

  // 分割线
  html = html.replace(/^---+$/gm, '<hr class="my-4 border-gray-200" />');

  // 段落处理
  const paragraphs = html.split(/\n\n+/);
  html = paragraphs.map(p => {
    p = p.trim();
    if (!p) return '';
    if (p.startsWith('<h') || p.startsWith('<blockquote') || p.startsWith('<hr')) return p;
    const lines = p.split('\n').filter(l => l.trim());
    if (lines.length === 0) return '';
    return `<p class="leading-loose text-gray-800 mb-3">${lines.join('<br/>')}</p>`;
  }).filter(Boolean).join('\n');

  return html;
}

function countWords(text: string): number {
  return text.replace(/[#*_`>~\-\[\]()！？。，、：；""'']/g, '').replace(/\s+/g, '').length;
}

export default function MarkdownEditor({ value, onChange, placeholder, onSelectionChange }: Props) {
  const [mode, setMode] = useState<'split' | 'edit' | 'preview'>('split');
  const [copied, setCopied] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const wordCount = countWords(value);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSelect = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta || !onSelectionChange) return;
    const selected = value.slice(ta.selectionStart, ta.selectionEnd);
    onSelectionChange(selected);
  }, [value, onSelectionChange]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const ta = e.currentTarget;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const newValue = value.slice(0, start) + '  ' + value.slice(end);
      onChange(newValue);
      setTimeout(() => { ta.selectionStart = ta.selectionEnd = start + 2; }, 0);
    }
  }, [value, onChange]);

  // 插入文本到光标位置（供父组件调用）
  useEffect(() => {
    // 暴露给外部的插入方法
    (window as typeof window & { insertToEditor?: (text: string) => void }).insertToEditor = (text: string) => {
      const ta = textareaRef.current;
      if (!ta) return;
      const start = ta.selectionStart;
      const newValue = value.slice(0, start) + '\n\n' + text + '\n\n';
      onChange(newValue);
    };
    return () => {
      delete (window as typeof window & { insertToEditor?: (text: string) => void }).insertToEditor;
    };
  }, [value, onChange]);

  const previewHtml = renderMarkdown(value);

  return (
    <div className="flex flex-col h-full">
      {/* 工具栏 */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-100 bg-white shrink-0">
        <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-0.5">
          {[
            { m: 'edit' as const, icon: Edit3, label: '编辑' },
            { m: 'split' as const, icon: null, label: '分屏' },
            { m: 'preview' as const, icon: Eye, label: '预览' },
          ].map(({ m, label }) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`px-2 py-1 text-xs rounded-md transition-colors ${
                mode === m ? 'bg-white text-gray-800 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-3">
          <span className="text-xs text-gray-400">{wordCount.toLocaleString()} 字</span>
          <button
            onClick={handleCopy}
            title="复制全文"
            className="p-1 text-gray-400 hover:text-gray-700 transition-colors"
          >
            {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
          </button>
        </div>
      </div>

      {/* 编辑/预览区 */}
      <div className="flex-1 overflow-hidden flex">
        {/* 编辑区 */}
        {(mode === 'edit' || mode === 'split') && (
          <div className={`${mode === 'split' ? 'w-1/2 border-r border-gray-100' : 'w-full'} h-full overflow-hidden flex flex-col`}>
            <textarea
              ref={textareaRef}
              value={value}
              onChange={e => onChange(e.target.value)}
              onSelect={handleSelect}
              onKeyDown={handleKeyDown}
              placeholder={placeholder || '开始写作...\n\n支持 Markdown 语法\n# 标题  **粗体**  *斜体*'}
              className="flex-1 w-full p-4 text-sm font-mono leading-relaxed text-gray-800 resize-none focus:outline-none bg-white"
              style={{ lineHeight: '1.8', letterSpacing: '0.01em' }}
            />
          </div>
        )}

        {/* 预览区 */}
        {(mode === 'preview' || mode === 'split') && (
          <div className={`${mode === 'split' ? 'w-1/2' : 'w-full'} h-full overflow-y-auto p-4 bg-white`}>
            {value.trim() ? (
              <div
                className="prose max-w-none text-sm"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            ) : (
              <div className="flex items-center justify-center h-full text-gray-300 text-sm">
                预览区
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
