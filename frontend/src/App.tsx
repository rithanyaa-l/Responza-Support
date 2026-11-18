import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { UsersPage } from '@/features/admin/UsersPage';
import { MediaPage } from '@/features/media/MediaPage';
import { AppShell } from '@/layout/AppShell';
import { HomePage } from '@/pages/HomePage';
import { LoginPage } from '@/pages/LoginPage';

export function App() {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user) return <LoginPage />;

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<HomePage />} />
        <Route path="videos" element={<MediaPage kind="video" />} />
        <Route path="documents" element={<MediaPage kind="doc" />} />
        {user.role === 'admin' && <Route path="admin/access" element={<UsersPage />} />}
        {user.role === 'admin' && <Route path="admin/users" element={<Navigate to="/admin/access" replace />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
