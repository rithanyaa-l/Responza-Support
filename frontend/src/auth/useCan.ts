import { useCallback } from 'react';
import type { Permission, Template } from '@/types/api';
import { useAuth } from './AuthProvider';

/**
 * Permission checks for showing or hiding actions. The server enforces the same rules,
 * so this only keeps people from seeing buttons they cannot use.
 */
export function useCan() {
  const { user } = useAuth();
  const can = useCallback((p: Permission) => !!user?.permissions.includes(p), [user]);
  const canDeleteTemplate = useCallback(
    (t: Pick<Template, 'ownerId'>) => can('templates.delete_any') || (can('templates.delete_own') && !!user && t.ownerId === user.id),
    [can, user],
  );
  const canDeleteMedia = useCallback(
    (m: { uploadedById: string | null }) => can('media.delete_any') || (can('media.delete_own') && !!user && m.uploadedById === user.id),
    [can, user],
  );
  const canRenameMedia = useCallback(
    (m: { uploadedById: string | null }) => can('media.delete_any') || (can('media.upload') && !!user && m.uploadedById === user.id),
    [can, user],
  );
  return { can, canDeleteTemplate, canDeleteMedia, canRenameMedia };
}
