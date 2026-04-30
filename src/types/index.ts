export interface Novel {
  id: number;
  title: string;
  description: string;
  genre: string;
  status: 'draft' | 'writing' | 'done';
  cover_color: string;
  word_count: number;
  target_word_count: number;
  narrative_structure: string;
  created_at: string;
  updated_at: string;
}

export interface Chapter {
  id: number;
  novel_id: number;
  parent_id: number | null;
  type: 'volume' | 'chapter' | 'section';
  title: string;
  summary: string;
  content: string;
  order_index: number;
  word_count: number;
  status: 'outline' | 'draft' | 'done';
  pov_character_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface Character {
  id: number;
  novel_id: number;
  name: string;
  role: 'protagonist' | 'antagonist' | 'supporting' | 'minor';
  age: string;
  gender: string;
  appearance: string;
  personality: string;
  background: string;
  motivation: string;
  secrets: string;
  arc: string;
  tags: string;
  created_at: string;
  updated_at: string;
}

export interface CharacterRelation {
  id: number;
  novel_id: number;
  char_a_id: number;
  char_b_id: number;
  relation_type: 'love' | 'hate' | 'ally' | 'enemy' | 'family' | 'mentor' | 'rival' | 'neutral';
  description: string;
}

export interface WorldSetting {
  id: number;
  novel_id: number;
  category: 'rule' | 'location' | 'item' | 'faction' | 'culture' | 'history' | 'other';
  title: string;
  content: string;
  tags: string;
  created_at: string;
  updated_at: string;
}

export interface ChapterMemory {
  id: number;
  novel_id: number;
  chapter_id: number;
  chapter_title?: string;
  summary: string;
  key_events: string;
  character_states: string;
  foreshadowing: string;
  created_at: string;
  updated_at: string;
}

export interface ContentVersion {
  id: number;
  chapter_id: number;
  version_note: string;
  word_count: number;
  created_at: string;
}

export type Page = 'home' | 'editor' | 'characters' | 'world' | 'analytics';

export interface AppState {
  page: Page;
  novelId?: number;
  chapterId?: number;
  novel?: Novel;
}

export const RELATION_TYPES: Record<CharacterRelation['relation_type'], { label: string; color: string }> = {
  love: { label: '爱情', color: '#ef4444' },
  hate: { label: '仇恨', color: '#1f2937' },
  ally: { label: '同盟', color: '#3b82f6' },
  enemy: { label: '敌对', color: '#f97316' },
  family: { label: '家族', color: '#22c55e' },
  mentor: { label: '师徒', color: '#8b5cf6' },
  rival: { label: '对手', color: '#f59e0b' },
  neutral: { label: '中立', color: '#9ca3af' },
};

export const CHAPTER_STATUS: Record<Chapter['status'], { label: string; color: string }> = {
  outline: { label: '大纲', color: '#9ca3af' },
  draft: { label: '草稿', color: '#f59e0b' },
  done: { label: '完成', color: '#22c55e' },
};

export const WORLD_CATEGORIES: Record<WorldSetting['category'], string> = {
  rule: '规则法则',
  location: '地点场景',
  item: '物品道具',
  faction: '势力组织',
  culture: '文化风俗',
  history: '历史背景',
  other: '其他',
};

export const COVER_COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444',
  '#f97316', '#f59e0b', '#22c55e', '#14b8a6',
  '#06b6d4', '#3b82f6', '#1d4ed8', '#374151',
];
