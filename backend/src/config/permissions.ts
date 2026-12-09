import type { Role } from '../models/User.js';

/**
 * Everything an admin can grant or withhold per user. Admins always hold every permission;
 * agents and support users get their role's defaults unless an admin has set custom permissions for them.
 * Managing users and access is not a permission: it stays with the admin role.
 */
export const PERMISSION_CATALOG = [
  { key: 'templates.create', group: 'Templates', label: 'Create templates', description: 'Use the "Add new template" form.' },
  { key: 'templates.edit', group: 'Templates', label: 'Edit templates', description: 'Change any template with Edit.' },
  { key: 'templates.delete_own', group: 'Templates', label: 'Delete own templates', description: 'Delete templates they created.' },
  { key: 'templates.delete_any', group: 'Templates', label: 'Delete any template', description: 'Delete templates created by anyone, including built-in ones.' },
  { key: 'templates.import', group: 'Templates', label: 'Import templates', description: 'Add templates from a JSON or CSV file.' },
  { key: 'templates.export', group: 'Templates', label: 'Export templates', description: 'Download selected templates as JSON or CSV.' },
  { key: 'media.upload', group: 'Learning hub', label: 'Upload videos and documents', description: 'Add files to the learning hub.' },
  { key: 'media.download', group: 'Learning hub', label: 'Download videos and documents', description: 'Save files from the learning hub to their computer.' },
  { key: 'media.delete_own', group: 'Learning hub', label: 'Delete own files', description: 'Delete videos and documents they uploaded.' },
  { key: 'media.delete_any', group: 'Learning hub', label: 'Delete any file', description: 'Delete videos and documents uploaded by anyone.' },
  { key: 'ai.use', group: 'Find a reply', label: 'Use AI suggestions', description: 'Let the AI pick a template and write the reply.' },
] as const;

export type Permission = (typeof PERMISSION_CATALOG)[number]['key'];
export const ALL_PERMISSIONS: Permission[] = PERMISSION_CATALOG.map((p) => p.key);

export const AGENT_DEFAULTS: Permission[] = [
  'templates.create',
  'templates.edit',
  'templates.delete_own',
  'templates.export',
  'media.upload',
  'media.download',
  'media.delete_own',
  'ai.use',
];

/** Support users can never download (export templates, download files) or delete anything. */
export const SUPPORT_BLOCKED: Permission[] = [
  'templates.delete_own',
  'templates.delete_any',
  'templates.export',
  'media.download',
  'media.delete_own',
  'media.delete_any',
];

export const SUPPORT_DEFAULTS: Permission[] = ['templates.create', 'templates.edit', 'media.upload', 'ai.use'];

export const ROLE_DEFAULTS: Record<Role, Permission[]> = {
  admin: ALL_PERMISSIONS,
  agent: AGENT_DEFAULTS,
  support: SUPPORT_DEFAULTS,
};

export const isPermission = (v: string): v is Permission => (ALL_PERMISSIONS as string[]).includes(v);

/** The permissions a user actually has: everything for admins, else their custom set or the role defaults. */
export function effectivePermissions(role: Role, custom: string[] | null | undefined): Permission[] {
  if (role === 'admin') return [...ALL_PERMISSIONS];
  const base = custom ? ALL_PERMISSIONS.filter((p) => custom.includes(p)) : [...(ROLE_DEFAULTS[role] ?? AGENT_DEFAULTS)];
  return role === 'support' ? base.filter((p) => !SUPPORT_BLOCKED.includes(p)) : base;
}
