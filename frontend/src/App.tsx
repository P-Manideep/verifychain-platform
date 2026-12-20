import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { ThemeProvider } from './components/common/ThemeProvider';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import NewLogin from './pages/NewLogin';
import NewRegister from './pages/NewRegister';
import NewDashboard from './pages/NewDashboard';
import PublicVerify from './pages/PublicVerify';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-600/30 border-t-blue-600" />
      </div>
    );
  }

  return user ? <>{children}</> : <Navigate to="/login" replace />;
};

const HomeRedirect: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  return <Navigate to={user ? '/dashboard' : '/verify'} replace />;
};

const App: React.FC = () => {
  return (
    <ThemeProvider defaultTheme="dark" storageKey="verifychain-theme">
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/verify" element={<PublicVerify />} />
            <Route path="/login" element={<NewLogin />} />
            <Route path="/register" element={<NewRegister />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <NewDashboard />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            className:
              '!bg-slate-900 !text-white !border !border-slate-700 !rounded-xl !text-sm !font-medium',
          }}
        />
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;