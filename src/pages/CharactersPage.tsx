import { useState, useEffect } from 'react';
import { Plus, Users, X, Save, Loader2, Trash2 } from 'lucide-react';
import type { Character, CharacterRelation } from '../types';
import { RELATION_TYPES } from '../types';
import RelationshipGraph from '../components/RelationshipGraph';

interface Props {
  novelId: number;
}

type Role = Character['role'];
const ROLES: { value: Role; label: string; color: string }[] = [
  { value: 'protagonist', label: '主角', color: '#6366f1' },
  { value: 'antagonist', label: '反派', color: '#ef4444' },
  { value: 'supporting', label: '配角', color: '#22c55e' },
  { value: 'minor', label: '次要', color: '#9ca3af' },
];

const EMPTY_CHAR: Omit<Character, 'id' | 'novel_id' | 'created_at' | 'updated_at'> = {
  name: '', role: 'supporting', age: '', gender: '', appearance: '', personality: '',
  background: '', motivation: '', secrets: '', arc: '', tags: '[]',
};

const FIELDS: { key: keyof typeof EMPTY_CHAR; label: string; multiline?: boolean }[] = [
  { key: 'name', label: '姓名' },
  { key: 'age', label: '年龄' },
  { key: 'gender', label: '性别' },
  { key: 'appearance', label: '外貌描述', multiline: true },
  { key: 'personality', label: '性格特点', multiline: true },
  { key: 'background', label: '背景故事', multiline: true },
  { key: 'motivation', label: '核心动机', multiline: true },
  { key: 'secrets', label: '隐藏秘密', multiline: true },
  { key: 'arc', label: '人物弧光', multiline: true },
];

export default function CharactersPage({ novelId }: Props) {
  const [characters, setCharacters] = useState<Character[]>([]);
  const [relations, setRelations] = useState<CharacterRelation[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<typeof EMPTY_CHAR>({ ...EMPTY_CHAR });
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showRelationForm, setShowRelationForm] = useState(false);
  const [relForm, setRelForm] = useState({ char_b_id: '', relation_type: 'ally', description: '' });
  const [activeView, setActiveView] = useState<'list' | 'graph'>('list');

  const fetchAll = async () => {
    const [charRes, relRes] = await Promise.all([
      fetch(`./api/novels/${novelId}/characters`),
      fetch(`./api/novels/${novelId}/relations`),
    ]);
    const chars = await charRes.json();
    const rels = await relRes.json();
    setCharacters(Array.isArray(chars) ? chars : []);
    setRelations(Array.isArray(rels) ? rels : []);
  };

  useEffect(() => { fetchAll(); }, [novelId]);

  const selectChar = (ch: Character) => {
    setSelectedId(ch.id);
    setIsNew(false);
    setEditForm({
      name: ch.name, role: ch.role, age: ch.age, gender: ch.gender,
      appearance: ch.appearance, personality: ch.personality, background: ch.background,
      motivation: ch.motivation, secrets: ch.secrets, arc: ch.arc,
      tags: ch.tags,
    });
    setShowRelationForm(false);
  };

  const startNew = () => {
    setSelectedId(null);
    setIsNew(true);
    setEditForm({ ...EMPTY_CHAR });
    setShowRelationForm(false);
  };

  const handleSave = async () => {
    if (!editForm.name.trim()) { alert('请输入人物姓名'); return; }
    setSaving(true);
    try {
      if (isNew) {
        const res = await fetch(`./api/novels/${novelId}/characters`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(editForm),
        });
        const ch = await res.json();
        await fetchAll();
        setIsNew(false);
        setSelectedId(ch.id);
      } else if (selectedId) {
        await fetch(`./api/characters/${selectedId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(editForm),
        });
        await fetchAll();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定删除此人物？相关关系也将删除。')) return;
    await fetch(`./api/characters/${id}`, { method: 'DELETE' });
    if (selectedId === id) { setSelectedId(null); setIsNew(false); }
    await fetchAll();
  };

  const handleAddRelation = async () => {
    if (!selectedId || !relForm.char_b_id) return;
    await fetch(`./api/novels/${novelId}/relations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        char_a_id: selectedId,
        char_b_id: Number(relForm.char_b_id),
        relation_type: relForm.relation_type,
        description: relForm.description,
      }),
    });
    setRelForm({ char_b_id: '', relation_type: 'ally', description: '' });
    setShowRelationForm(false);
    await fetchAll();
  };

  const handleDeleteRelation = async (relId: number) => {
    await fetch(`./api/relations/${relId}`, { method: 'DELETE' });
    await fetchAll();
  };

  const selectedChar = characters.find(c => c.id === selectedId);
  const charRelations = relations.filter(r => r.char_a_id === selectedId || r.char_b_id === selectedId);

  const roleGroup = (role: Role) => characters.filter(c => c.role === role);

  return (
    <div className="flex h-full overflow-hidden bg-gray-50">
      {/* 左侧：人物列表 */}
      <div className="w-52 shrink-0 bg-white border-r border-gray-100 flex flex-col">
        <div className="flex items-center px-3 py-2.5 border-b border-gray-100">
          <span className="text-sm font-semibold text-gray-700 flex-1">人物</span>
          <button
            onClick={startNew}
            className="flex items-center gap-1 px-2 py-1 text-xs bg-indigo-600 text-white rounded hover:bg-indigo-700 transition-colors"
          >
            <Plus size={11} /> 新增
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {ROLES.map(({ value: role, label, color }) => {
            const group = roleGroup(role);
            if (group.length === 0) return null;
            return (
              <div key={role} className="mb-3">
                <div className="flex items-center gap-1.5 px-1 mb-1">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                  <span className="text-xs font-medium text-gray-400">{label}</span>
                </div>
                {group.map(ch => (
                  <div
                    key={ch.id}
                    onClick={() => selectChar(ch)}
                    className={`group flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer transition-colors ${
                      selectedId === ch.id ? 'bg-indigo-50 text-indigo-700' : 'hover:bg-gray-50 text-gray-700'
                    }`}
                  >
                    <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                      style={{ backgroundColor: color }}>
                      {ch.name[0]}
                    </div>
                    <span className="text-xs font-medium flex-1 truncate">{ch.name}</span>
                    <button
                      onClick={e => { e.stopPropagation(); handleDelete(ch.id); }}
                      className="opacity-0 group-hover:opacity-100 p-0.5 text-gray-300 hover:text-red-500 transition-all"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))}
              </div>
            );
          })}
          {characters.length === 0 && (
            <div className="flex flex-col items-center justify-center py-10 text-gray-300">
              <Users size={28} className="mb-2" />
              <p className="text-xs">点击新增创建人物</p>
            </div>
          )}
        </div>
      </div>

      {/* 中间：人物详情 */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {(selectedChar || isNew) ? (
          <>
            <div className="flex items-center px-4 py-2.5 bg-white border-b border-gray-100 shrink-0">
              <span className="text-sm font-semibold text-gray-800 flex-1">
                {isNew ? '新建人物' : `编辑：${selectedChar?.name}`}
              </span>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white text-xs font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
              >
                {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                保存
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {/* 角色类型 */}
              <div className="flex gap-2 mb-4">
                {ROLES.map(({ value, label, color }) => (
                  <button
                    key={value}
                    onClick={() => setEditForm(p => ({ ...p, role: value }))}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                      editForm.role === value
                        ? 'text-white border-transparent'
                        : 'text-gray-500 border-gray-200 hover:border-gray-300'
                    }`}
                    style={editForm.role === value ? { backgroundColor: color, borderColor: color } : {}}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* 表单字段 */}
              <div className="grid grid-cols-2 gap-3">
                {FIELDS.map(({ key, label, multiline }) => (
                  <div key={key} className={multiline ? 'col-span-2' : ''}>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
                    {multiline ? (
                      <textarea
                        value={editForm[key] as string}
                        onChange={e => setEditForm(p => ({ ...p, [key]: e.target.value }))}
                        rows={3}
                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-indigo-300"
                      />
                    ) : (
                      <input
                        type="text"
                        value={editForm[key] as string}
                        onChange={e => setEditForm(p => ({ ...p, [key]: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-300"
                      />
                    )}
                  </div>
                ))}
              </div>

              {/* 人物关系 */}
              {!isNew && selectedId && (
                <div className="mt-6">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-semibold text-gray-700">人物关系</h4>
                    <button
                      onClick={() => setShowRelationForm(!showRelationForm)}
                      className="text-xs text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
                    >
                      <Plus size={12} /> 添加关系
                    </button>
                  </div>

                  {showRelationForm && (
                    <div className="mb-3 p-3 bg-indigo-50 border border-indigo-100 rounded-lg space-y-2">
                      <select
                        value={relForm.char_b_id}
                        onChange={e => setRelForm(p => ({ ...p, char_b_id: e.target.value }))}
                        className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-300"
                      >
                        <option value="">选择关联人物...</option>
                        {characters.filter(c => c.id !== selectedId).map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                      <select
                        value={relForm.relation_type}
                        onChange={e => setRelForm(p => ({ ...p, relation_type: e.target.value }))}
                        className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-300"
                      >
                        {Object.entries(RELATION_TYPES).map(([t, { label }]) => (
                          <option key={t} value={t}>{label}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="关系描述（可选）"
                        value={relForm.description}
                        onChange={e => setRelForm(p => ({ ...p, description: e.target.value }))}
                        className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-300"
                      />
                      <div className="flex gap-2 justify-end">
                        <button onClick={() => setShowRelationForm(false)} className="text-xs text-gray-500">取消</button>
                        <button onClick={handleAddRelation} className="text-xs px-2 py-1 bg-indigo-600 text-white rounded hover:bg-indigo-700">确定</button>
                      </div>
                    </div>
                  )}

                  {charRelations.length === 0 ? (
                    <p className="text-xs text-gray-400">暂无关系，点击"添加关系"建立人物关联</p>
                  ) : (
                    <div className="space-y-1.5">
                      {charRelations.map(rel => {
                        const otherId = rel.char_a_id === selectedId ? rel.char_b_id : rel.char_a_id;
                        const other = characters.find(c => c.id === otherId);
                        const relInfo = RELATION_TYPES[rel.relation_type];
                        return (
                          <div key={rel.id} className="flex items-center gap-2 px-3 py-2 bg-white border border-gray-100 rounded-lg">
                            <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: relInfo?.color }} />
                            <span className="text-xs font-medium text-gray-700 flex-1">{other?.name || '未知'}</span>
                            <span className="text-xs text-gray-400" style={{ color: relInfo?.color }}>{relInfo?.label}</span>
                            {rel.description && <span className="text-xs text-gray-400 truncate max-w-20">{rel.description}</span>}
                            <button onClick={() => handleDeleteRelation(rel.id)} className="p-0.5 text-gray-300 hover:text-red-500">
                              <X size={11} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-gray-300">
            <Users size={40} className="mb-3" />
            <p className="text-sm">选择人物查看详情，或点击"新增"创建</p>
          </div>
        )}
      </div>

      {/* 右侧：关系图 */}
      <div className="w-96 shrink-0 bg-white border-l border-gray-100 flex flex-col">
        <div className="flex items-center px-3 py-2.5 border-b border-gray-100">
          <div className="flex gap-1 bg-gray-100 rounded-lg p-0.5">
            {[{ key: 'list' as const, label: '列表' }, { key: 'graph' as const, label: '关系图' }].map(({ key, label }) => (
              <button key={key} onClick={() => setActiveView(key)}
                className={`px-3 py-1 text-xs rounded-md transition-colors ${activeView === key ? 'bg-white text-gray-800 shadow-sm' : 'text-gray-500'}`}>
                {label}
              </button>
            ))}
          </div>
          <span className="ml-auto text-xs text-gray-400">{characters.length} 个人物 · {relations.length} 段关系</span>
        </div>
        <div className="flex-1 overflow-hidden relative p-2">
          {activeView === 'graph' ? (
            <RelationshipGraph
              characters={characters}
              relations={relations}
            />
          ) : (
            <div className="h-full overflow-y-auto space-y-2 p-1">
              {relations.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-gray-300">
                  <div className="text-4xl mb-3">🔗</div>
                  <p className="text-xs">暂无关系，在人物详情中添加</p>
                </div>
              ) : (
                relations.map(rel => {
                  const a = characters.find(c => c.id === rel.char_a_id);
                  const b = characters.find(c => c.id === rel.char_b_id);
                  const relInfo = RELATION_TYPES[rel.relation_type];
                  return (
                    <div key={rel.id} className="flex items-center gap-2 px-3 py-2 border border-gray-100 rounded-lg bg-gray-50">
                      <span className="text-xs font-medium text-gray-800">{a?.name}</span>
                      <div className="flex-1 flex items-center gap-1">
                        <div className="flex-1 h-px" style={{ backgroundColor: relInfo?.color }} />
                        <span className="text-xs px-1.5" style={{ color: relInfo?.color }}>{relInfo?.label}</span>
                        <div className="flex-1 h-px" style={{ backgroundColor: relInfo?.color }} />
                      </div>
                      <span className="text-xs font-medium text-gray-800">{b?.name}</span>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
