import { useState } from 'react';
import { Plus, ChevronRight, ChevronDown, BookOpen, Layers, AlignLeft, Trash2, GripVertical } from 'lucide-react';
import type { Chapter } from '../types';
import { CHAPTER_STATUS } from '../types';

interface Props {
  chapters: Chapter[];
  selectedId?: number;
  onSelect: (chapter: Chapter) => void;
  onAdd: (type: Chapter['type'], parentId?: number) => void;
  onDelete: (id: number) => void;
  onReorder: (items: { id: number; order_index: number; parent_id: number | null }[]) => void;
}

const TYPE_ICONS: Record<Chapter['type'], React.ElementType> = {
  volume: Layers,
  chapter: BookOpen,
  section: AlignLeft,
};


function buildTree(chapters: Chapter[]): Chapter[] {
  return chapters.slice().sort((a, b) => a.order_index - b.order_index || a.id - b.id);
}

function getChildren(chapters: Chapter[], parentId: number | null): Chapter[] {
  return chapters.filter(c => c.parent_id === parentId).sort((a, b) => a.order_index - b.order_index || a.id - b.id);
}

interface NodeProps {
  chapter: Chapter;
  chapters: Chapter[];
  level: number;
  selectedId?: number;
  onSelect: (c: Chapter) => void;
  onAdd: (type: Chapter['type'], parentId?: number) => void;
  onDelete: (id: number) => void;
  dragState: { dragging: number | null; over: number | null };
  setDragState: (s: { dragging: number | null; over: number | null }) => void;
  onDropOn: (targetId: number) => void;
}

function TreeNode({ chapter, chapters, level, selectedId, onSelect, onAdd, onDelete, dragState, setDragState, onDropOn }: NodeProps) {
  const [expanded, setExpanded] = useState(true);
  const children = getChildren(chapters, chapter.id);
  const Icon = TYPE_ICONS[chapter.type];
  const status = CHAPTER_STATUS[chapter.status];
  const isSelected = chapter.id === selectedId;
  const isDragging = dragState.dragging === chapter.id;
  const isOver = dragState.over === chapter.id;

  return (
    <div>
      <div
        draggable
        onDragStart={() => setDragState({ dragging: chapter.id, over: null })}
        onDragOver={e => { e.preventDefault(); setDragState({ ...dragState, over: chapter.id }); }}
        onDragEnd={() => setDragState({ dragging: null, over: null })}
        onDrop={e => { e.preventDefault(); onDropOn(chapter.id); }}
        className={`group flex items-center gap-1.5 px-2 py-1.5 rounded-lg cursor-pointer transition-all select-none ${
          isSelected ? 'bg-indigo-50 text-indigo-700' : 'hover:bg-gray-100 text-gray-700'
        } ${isDragging ? 'opacity-40' : ''} ${isOver ? 'bg-blue-50 ring-1 ring-blue-300' : ''} ${level > 0 ? 'ml-' + (level * 3) : ''}`}
        onClick={() => onSelect(chapter)}
      >
        <GripVertical size={12} className="text-gray-300 group-hover:text-gray-400 shrink-0 cursor-grab" />

        {children.length > 0 ? (
          <button
            onClick={e => { e.stopPropagation(); setExpanded(!expanded); }}
            className="p-0 hover:text-gray-900"
          >
            {expanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          </button>
        ) : (
          <span className="w-3" />
        )}

        <Icon size={13} className={isSelected ? 'text-indigo-600' : 'text-gray-400'} />

        <span className="flex-1 text-xs font-medium truncate">{chapter.title}</span>

        <div
          className="w-1.5 h-1.5 rounded-full shrink-0"
          style={{ backgroundColor: status.color }}
          title={status.label}
        />

        {chapter.type !== 'section' && (
          <button
            onClick={e => {
              e.stopPropagation();
              const nextType: Chapter['type'] = chapter.type === 'volume' ? 'chapter' : 'section';
              onAdd(nextType, chapter.id);
            }}
            className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-indigo-600 transition-opacity"
            title="添加子项"
          >
            <Plus size={11} />
          </button>
        )}
        <button
          onClick={e => { e.stopPropagation(); onDelete(chapter.id); }}
          className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-red-500 transition-opacity"
        >
          <Trash2 size={11} />
        </button>
      </div>

      {expanded && children.length > 0 && (
        <div>
          {children.map(child => (
            <TreeNode
              key={child.id}
              chapter={child}
              chapters={chapters}
              level={level + 1}
              selectedId={selectedId}
              onSelect={onSelect}
              onAdd={onAdd}
              onDelete={onDelete}
              dragState={dragState}
              setDragState={setDragState}
              onDropOn={onDropOn}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function OutlineTree({ chapters, selectedId, onSelect, onAdd, onDelete, onReorder }: Props) {
  const [dragState, setDragState] = useState<{ dragging: number | null; over: number | null }>({ dragging: null, over: null });
  const roots = getChildren(buildTree(chapters), null);

  const handleDropOn = (targetId: number) => {
    if (!dragState.dragging || dragState.dragging === targetId) return;
    const dragged = chapters.find(c => c.id === dragState.dragging);
    const target = chapters.find(c => c.id === targetId);
    if (!dragged || !target) return;

    // 简单：将拖拽项插入目标之前（同层级）
    const siblings = chapters
      .filter(c => c.parent_id === target.parent_id)
      .sort((a, b) => a.order_index - b.order_index || a.id - b.id);

    const targetIdx = siblings.findIndex(c => c.id === target.id);
    const withoutDragged = siblings.filter(c => c.id !== dragged.id);
    withoutDragged.splice(targetIdx, 0, { ...dragged, parent_id: target.parent_id });

    const reordered = withoutDragged.map((c, i) => ({
      id: c.id,
      order_index: i,
      parent_id: target.parent_id,
    }));
    onReorder(reordered);
    setDragState({ dragging: null, over: null });
  };

  return (
    <div className="flex flex-col h-full">
      {/* 工具栏 */}
      <div className="flex items-center gap-1 px-3 py-2 border-b border-gray-100">
        <span className="text-xs font-semibold text-gray-500 mr-auto">大纲</span>
        <button
          onClick={() => onAdd('volume')}
          title="添加卷"
          className="flex items-center gap-1 px-2 py-1 text-xs text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors"
        >
          <Plus size={12} /> 卷
        </button>
        <button
          onClick={() => onAdd('chapter')}
          title="添加章"
          className="flex items-center gap-1 px-2 py-1 text-xs text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors"
        >
          <Plus size={12} /> 章
        </button>
      </div>

      {/* 树形列表 */}
      <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
        {chapters.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-gray-400">
            <BookOpen size={24} className="mb-2 opacity-40" />
            <p className="text-xs">点击上方添加章节</p>
          </div>
        ) : (
          roots.map(ch => (
            <TreeNode
              key={ch.id}
              chapter={ch}
              chapters={chapters}
              level={0}
              selectedId={selectedId}
              onSelect={onSelect}
              onAdd={onAdd}
              onDelete={onDelete}
              dragState={dragState}
              setDragState={setDragState}
              onDropOn={handleDropOn}
            />
          ))
        )}
      </div>
    </div>
  );
}
