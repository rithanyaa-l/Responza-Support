export type Role = 'admin' | 'agent' | 'support';
export type Severity = 'Low' | 'Medium' | 'High' | 'Critical';
export type TemplateType = 'text';
export type MediaKind = 'video' | 'doc';

export type Permission =
  | 'templates.create'
  | 'templates.edit'
  | 'templates.delete_own'
  | 'templates.delete_any'
  | 'templates.import'
  | 'templates.export'
  | 'media.upload'
  | 'media.download'
  | 'media.delete_own'
  | 'media.delete_any'
  | 'ai.use';

export interface PermissionInfo {
  key: Permission;
  group: string;
  label: string;
  description: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  /** Effective permissions (admins have all). */
  permissions: Permission[];
  /** True when an admin set custom permissions instead of the role defaults. */
  customPermissions: boolean;
  designation: string;
  team: string;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface Template {
  id: string;
  title: string;
  keywords: string[];
  module: string;
  severity: Severity;
  type: TemplateType;
  customerReply: string;
  debugNotes: string;
  ownerId: string | null;
  ownerName: string;
  updatedByName: string;
  usageCount: number;
  starred: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface TemplateInput {
  title: string;
  keywords: string[];
  module: string;
  severity: Severity;
  type: TemplateType;
  customerReply: string;
  debugNotes: string;
}

export type SortKey = 'new' | 'az' | 'sev' | 'use';
export interface TemplateFilters {
  title: string;
  module: string;
  keyword: string;
  type: 'all' | TemplateType;
  starred: boolean;
  sort: SortKey;
}

export interface NameCount {
  name: string;
  count: number;
}
export interface CoverageRow {
  module: string;
  counts: Record<Severity, number>;
  gap: boolean;
}
export interface TemplateSummary {
  stats: { templates: number; modules: number; keywords: number; starred: number };
  typeCounts: { all: number; text: number };
  modules: NameCount[];
  /** Template modules plus modules added in Videos / Documents, for the create and edit forms. */
  moduleOptions: NameCount[];
  keywords: NameCount[];
  coverage: CoverageRow[];
}

export interface MatchLevel {
  key: 's-strong' | 's-good' | 's-poss';
  label: string;
}
export interface LocalMatch {
  template: Template;
  score: number;
  hits: string[];
  moduleHit: boolean;
  level: MatchLevel;
}
export interface SuggestResponse {
  matches: LocalMatch[];
  detectedModules: string[];
  guessedModule: string;
  customerName: string;
  fallback: Template | null;
}

export interface AiData {
  issue_summary: string;
  module: string;
  customer_name: string;
  best_template_id: string;
  confidence: number;
  reason: string;
  alternatives: { id: string; confidence: number }[];
  reply_no_problem: string;
  reply_debug: string;
}
export interface FeedbackStats {
  up: number;
  down: number;
}
export interface AiResponse {
  suggestionId: string;
  data: AiData;
  bestTemplate: Template | null;
  alternatives: { template: Template; confidence: number }[];
  feedback: FeedbackStats;
}

export interface MediaItem {
  id: string;
  kind: MediaKind;
  title: string;
  module: string;
  filename: string;
  mime: string;
  size: number;
  related: string[];
  uploadedById: string | null;
  uploadedByName: string;
  createdAt: string;
}
