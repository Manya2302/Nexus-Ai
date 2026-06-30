import { useState, useEffect } from 'react';
import { Login } from './components/Login';
import { Dashboard } from './components/Dashboard';
import { api } from './services/api';
import type { User } from './types';
import { Cpu } from 'lucide-react';

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('nexus_token');
      if (token) {
        try {
          const userData = await api.getMe();
          setUser(userData);
        } catch (e) {
          console.error('Failed to validate session:', e);
          localStorage.removeItem('nexus_token');
        }
      }
      setLoading(false);
    };
    checkAuth();
  }, []);

  const handleAuthSuccess = (authenticatedUser: User) => {
    setUser(authenticatedUser);
  };

  const handleLogout = () => {
    localStorage.removeItem('nexus_token');
    setUser(null);
  };

  if (loading) {
    return (
      <div style={loadingContainerStyle}>
        <div style={spinnerWrapperStyle}>
          <Cpu size={48} color="#06b6d4" className="animate-pulse" style={iconStyle} />
          <h2 style={{ fontSize: '20px', fontWeight: '700', marginTop: '16px' }}>Nexus AI</h2>
          <p style={{ fontSize: '13px', color: '#6b7280', marginTop: '4px' }}>Loading environment console...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {user ? (
        <Dashboard user={user} onLogout={handleLogout} />
      ) : (
        <Login onAuthSuccess={handleAuthSuccess} />
      )}
    </>
  );
}

const loadingContainerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: '100vh',
  width: '100vw',
  backgroundColor: '#0a0c10',
  color: '#f3f4f6',
  fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
};

const spinnerWrapperStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  textAlign: 'center',
};

const iconStyle: React.CSSProperties = {
  animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
};

export default App;
