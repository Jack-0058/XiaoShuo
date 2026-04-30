import { useMemo, useState } from 'react';
import type { Character, CharacterRelation } from '../types';
import { RELATION_TYPES } from '../types';

interface Props {
  characters: Character[];
  relations: CharacterRelation[];
  onClickRelation?: (relation: CharacterRelation) => void;
}

interface NodePos {
  x: number;
  y: number;
  char: Character;
}

const ROLE_ORDER: Record<string, number> = { protagonist: 0, antagonist: 1, supporting: 2, minor: 3 };
const ROLE_COLORS: Record<string, string> = {
  protagonist: '#6366f1',
  antagonist: '#ef4444',
  supporting: '#22c55e',
  minor: '#9ca3af',
};
const ROLE_LABELS: Record<string, string> = {
  protagonist: '主角',
  antagonist: '反派',
  supporting: '配角',
  minor: '次要',
};

export default function RelationshipGraph({ characters, relations, onClickRelation }: Props) {
  const [hoveredRel, setHoveredRel] = useState<number | null>(null);

  const W = 480, H = 380;
  const CX = W / 2, CY = H / 2;

  const nodePositions = useMemo<NodePos[]>(() => {
    if (characters.length === 0) return [];

    const sorted = [...characters].sort((a, b) =>
      (ROLE_ORDER[a.role] ?? 4) - (ROLE_ORDER[b.role] ?? 4)
    );

    const protagonists = sorted.filter(c => c.role === 'protagonist');
    const others = sorted.filter(c => c.role !== 'protagonist');

    if (protagonists.length === 1 && characters.length > 1) {
      const positions: NodePos[] = [{ x: CX, y: CY, char: protagonists[0] }];
      const R = Math.min(CX, CY) * 0.75;
      others.forEach((ch, i) => {
        const angle = (i / others.length) * Math.PI * 2 - Math.PI / 2;
        positions.push({ x: CX + R * Math.cos(angle), y: CY + R * Math.sin(angle), char: ch });
      });
      return positions;
    }

    // 环形布局
    const R = Math.min(CX, CY) * 0.7;
    return sorted.map((ch, i) => {
      const angle = (i / sorted.length) * Math.PI * 2 - Math.PI / 2;
      return { x: CX + R * Math.cos(angle), y: CY + R * Math.sin(angle), char: ch };
    });
  }, [characters]);

  const posMap = useMemo(() => {
    const m = new Map<number, NodePos>();
    nodePositions.forEach(n => m.set(n.char.id, n));
    return m;
  }, [nodePositions]);

  if (characters.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-gray-300">
        <div className="text-5xl mb-3">👥</div>
        <p className="text-sm">添加人物后显示关系图</p>
      </div>
    );
  }

  return (
    <div className="w-full h-full overflow-hidden">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full" style={{ maxHeight: '100%' }}>
        {/* 关系连线 */}
        {relations.map(rel => {
          const a = posMap.get(rel.char_a_id);
          const b = posMap.get(rel.char_b_id);
          if (!a || !b) return null;
          const relInfo = RELATION_TYPES[rel.relation_type] || { color: '#9ca3af', label: '' };
          const isHovered = hoveredRel === rel.id;
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;

          return (
            <g key={rel.id}>
              <line
                x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                stroke={relInfo.color}
                strokeWidth={isHovered ? 2.5 : 1.5}
                strokeOpacity={isHovered ? 1 : 0.6}
                strokeDasharray={rel.relation_type === 'neutral' ? '4 3' : undefined}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoveredRel(rel.id)}
                onMouseLeave={() => setHoveredRel(null)}
                onClick={() => onClickRelation?.(rel)}
              />
              {/* 关系标签 */}
              {isHovered && (
                <g>
                  <rect
                    x={mx - 20} y={my - 9} width={40} height={16}
                    rx={3} fill="white" stroke={relInfo.color} strokeWidth={1}
                  />
                  <text x={mx} y={my + 3} textAnchor="middle" fontSize={9} fill={relInfo.color} fontWeight={600}>
                    {relInfo.label}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* 人物节点 */}
        {nodePositions.map(({ x, y, char }) => {
          const color = ROLE_COLORS[char.role] || '#9ca3af';
          const name = char.name.length > 4 ? char.name.slice(0, 4) : char.name;
          return (
            <g key={char.id}>
              <circle cx={x} cy={y} r={22} fill={color} fillOpacity={0.15} stroke={color} strokeWidth={2} />
              <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="middle" fontSize={10} fill={color} fontWeight={700}>
                {name}
              </text>
              <text x={x} y={y + 31} textAnchor="middle" fontSize={9} fill="#6b7280">
                {ROLE_LABELS[char.role] || ''}
              </text>
            </g>
          );
        })}
      </svg>

      {/* 图例 */}
      <div className="absolute bottom-2 left-2 flex flex-wrap gap-x-3 gap-y-1">
        {Object.entries(RELATION_TYPES).slice(0, 6).map(([type, { label, color }]) => (
          <div key={type} className="flex items-center gap-1">
            <div className="w-3 h-0.5 rounded" style={{ backgroundColor: color }} />
            <span className="text-xs text-gray-400">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
