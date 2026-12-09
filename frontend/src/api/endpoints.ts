import { api, uploadForm } from './http';
import type {
  AiResponse,
  FeedbackStats,
  MediaItem,
  MediaKind,
  Permission,
  PermissionInfo,
  Role,
  SuggestResponse,
  Template,
  TemplateFilters,
  TemplateInput,
  TemplateSummary,
  User,
} from '@/types/api';

export interface Session {
  user: User;
  accessToken: string;
}

export const authApi = {
  login: (email: string, password: string) => api.post<Session>('/auth/login', { email, password }),
  logout: () => api.post<void>('/auth/logout'),
  me: () => api.get<{ user: User }>('/auth/me'),
  updateProfile: (p: { name: string; designation: string; team: string }) => api.patch<{ user: User }>('/auth/me', p),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post<Session>('/auth/me/password', { currentPassword, newPassword }),
  stats: () => api.get<{ created: number; updated: number }>('/auth/me/stats'),
};

export const usersApi = {
  list: () => api.get<{ items: User[] }>('/users'),
  create: (u: { name: string; email: string; password: string; role: Role; team: string }) => api.post<{ user: User }>('/users', u),
  update: (
    id: string,
    u: Partial<Pick<User, 'name' | 'role' | 'active' | 'designation' | 'team'>> & { permissions?: Permission[] | null },
  ) => api.patch<{ user: User }>(`/users/${id}`, u),
  accessCatalog: () =>
    api.get<{ permissions: PermissionInfo[]; defaults: Record<Role, Permission[]>; blocked: { support: Permission[] } }>(
      '/users/access-catalog',
    ),
  resetPassword: (id: string, password: string) => api.post<void>(`/users/${id}/reset-password`, { password }),
};

const qs = (o: Record<string, string | number | boolean | undefined>) =>
  new URLSearchParams(
    Object.entries(o)
      .filter(([, v]) => v !== undefined && v !== '' && v !== false)
      .map(([k, v]) => [k, String(v)]),
  ).toString();

export const templatesApi = {
  list: (f: TemplateFilters) =>
    api.get<{ items: Template[]; total: number }>(
      `/templates?${qs({ ...f, type: f.type === 'all' ? undefined : f.type, limit: 1000 })}`,
    ),
  summary: () => api.get<TemplateSummary>('/templates/summary'),
  create: (t: TemplateInput) => api.post<{ template: Template }>('/templates', t),
  update: (id: string, t: TemplateInput) => api.put<{ template: Template }>(`/templates/${id}`, t),
  remove: (id: string) => api.del<{ deleted: number }>(`/templates/${id}`),
  bulkDelete: (ids: string[]) => api.post<{ deleted: number }>('/templates/bulk-delete', { ids }),
  restore: (ids: string[]) => api.post<{ restored: number }>('/templates/restore', { ids }),
  star: (id: string) => api.post<{ starred: boolean }>(`/templates/${id}/star`),
  use: (id: string) => api.post<{ usageCount: number }>(`/templates/${id}/use`),
  import: (items: Record<string, unknown>[]) =>
    api.post<{ imported: number; duplicates: number; ids: string[] }>('/templates/import', { items }),
  export: (ids: string[], format: 'json' | 'csv') =>
    api.get<Response>(`/templates/export?${qs({ ids: ids.join(','), format })}`, { raw: true }),
};

export const matchApi = {
  aiStatus: () => api.get<{ enabled: boolean }>('/match/ai/status'),
  suggest: (message: string, ocrText: string, signal?: AbortSignal) =>
    api.post<SuggestResponse>('/match/suggest', { message, ocrText }, { signal }),
  ai: (b: { message: string; ocrText: string; ticket: string; imageBase64?: string }, signal?: AbortSignal) =>
    api.post<AiResponse>('/match/ai', b, { signal }),
  feedback: (b: { suggestionId: string; templateId?: string; vote: 'up' | 'down'; reason?: string; confidence: number }) =>
    api.post<{ feedback: FeedbackStats }>('/match/feedback', b),
};

export const mediaApi = {
  list: () => api.get<{ items: MediaItem[] }>('/media'),
  access: (id: string) => api.post<{ url: string; downloadUrl: string | null }>(`/media/${id}/access`),
  remove: (id: string) => api.del<void>(`/media/${id}`),
  rename: (id: string, title: string) => api.patch<{ item: MediaItem }>(`/media/${id}`, { title }),
  /** `titles[i]` names `files[i]`; an empty title keeps the name taken from the file. */
  upload: (kind: MediaKind, module: string, related: string[], files: File[], onProgress: (pct: number) => void, titles: string[] = []) => {
    const form = new FormData();
    // Fields first: the server needs them before it starts streaming the files.
    form.append('kind', kind);
    form.append('module', module);
    related.forEach((r) => form.append('related', r));
    files.forEach((_, i) => form.append('title', (titles[i] ?? '').trim()));
    files.forEach((f) => form.append('files', f, f.name));
    return uploadForm<{ items: MediaItem[] }>('/media', form, onProgress);
  },
};
