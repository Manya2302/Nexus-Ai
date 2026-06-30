import React, { useState } from 'react';
import { api } from '../services/api';
import type { User } from '../types';
import { Cpu, Mail, Lock, User as UserIcon, ShieldAlert } from 'lucide-react';

interface LoginProps {
  onAuthSuccess: (user: User) => void;
}

export const Login: React.FC<LoginProps> = ({ onAuthSuccess }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isLogin) {
        await api.login(email, password);
      } else {
        await api.register(name, email, password);
        // Automatically login after successful registration
        await api.login(email, password);
      }
      
      const user = await api.getMe();
      onAuthSuccess(user);
    } catch (err: any) {
      setError(err.message || 'An error occurred during authentication.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={containerStyle}>
      <div style={backgroundGradientStyle}></div>
      <div style={backgroundGlowStyle}></div>
      
      <div className="glass-panel" style={cardStyle}>
        <div style={headerStyle}>
          <div style={iconContainerStyle}>
            <Cpu size={32} color="#06b6d4" />
          </div>
          <h1 style={titleStyle}>Nexus AI</h1>
          <p style={subtitleStyle}>Enterprise Intelligence Operating System</p>
        </div>

        {error && (
          <div style={errorContainerStyle}>
            <ShieldAlert size={18} color="#f43f5e" style={{ flexShrink: 0 }} />
            <span style={errorTextStyle}>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={formStyle}>
          {!isLogin && (
            <div style={inputGroupStyle}>
              <label style={labelStyle}>Full Name</label>
              <div style={inputContainerStyle}>
                <UserIcon size={16} style={inputIconStyle} />
                <input
                  type="text"
                  placeholder="John Doe"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="glass-input"
                  style={inputStyle}
                />
              </div>
            </div>
          )}

          <div style={inputGroupStyle}>
            <label style={labelStyle}>Email Address</label>
            <div style={inputContainerStyle}>
              <Mail size={16} style={inputIconStyle} />
              <input
                type="email"
                placeholder="admin@nexus.ai"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="glass-input"
                style={inputStyle}
              />
            </div>
          </div>

          <div style={inputGroupStyle}>
            <label style={labelStyle}>Password</label>
            <div style={inputContainerStyle}>
              <Lock size={16} style={inputIconStyle} />
              <input
                type="password"
                placeholder="••••••••"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="glass-input"
                style={inputStyle}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary"
            style={{ width: '100%', marginTop: '8px' }}
          >
            {loading ? 'Processing...' : isLogin ? 'Access Console' : 'Initialize Workspace'}
          </button>
        </form>

        <div style={switchContainerStyle}>
          <p style={switchTextStyle}>
            {isLogin ? "New to the platform?" : "Already registered?"}{' '}
            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                setError(null);
              }}
              style={switchButtonStyle}
            >
              {isLogin ? 'Register Organization' : 'Access Account'}
            </button>
          </p>
        </div>
        
        {isLogin && (
          <div style={hintStyle}>
            <p>💡 Tip: Use email <strong>admin@nexus.ai</strong> & password <strong>password123</strong> for demo account.</p>
          </div>
        )}
      </div>
    </div>
  );
};

// Styling structures
const containerStyle: React.CSSProperties = {
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: '100vh',
  width: '100vw',
  backgroundColor: '#0a0c10',
  padding: '24px',
  overflow: 'hidden',
};

const backgroundGradientStyle: React.CSSProperties = {
  position: 'absolute',
  top: '-10%',
  left: '-10%',
  right: '-10%',
  bottom: '-10%',
  backgroundImage: 'radial-gradient(circle at 75% 20%, rgba(99, 102, 241, 0.15), transparent 45%), radial-gradient(circle at 20% 80%, rgba(6, 182, 212, 0.15), transparent 45%)',
  pointerEvents: 'none',
  zIndex: 1,
};

const backgroundGlowStyle: React.CSSProperties = {
  position: 'absolute',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  width: '600px',
  height: '600px',
  background: 'radial-gradient(circle, rgba(99, 102, 241, 0.08) 0%, transparent 70%)',
  pointerEvents: 'none',
  zIndex: 1,
};

const cardStyle: React.CSSProperties = {
  position: 'relative',
  zIndex: 2,
  width: '100%',
  maxWidth: '440px',
  padding: '40px',
  display: 'flex',
  flexDirection: 'column',
  gap: '24px',
};

const headerStyle: React.CSSProperties = {
  textAlign: 'center',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '8px',
};

const iconContainerStyle: React.CSSProperties = {
  background: 'rgba(6, 182, 212, 0.1)',
  border: '1px solid rgba(6, 182, 212, 0.2)',
  padding: '16px',
  borderRadius: '16px',
  marginBottom: '8px',
  display: 'inline-flex',
};

const titleStyle: React.CSSProperties = {
  fontSize: '28px',
  fontWeight: '800',
  letterSpacing: '-0.025em',
  background: 'linear-gradient(135deg, #f3f4f6 0%, #9ca3af 100%)',
  WebkitBackgroundClip: 'text',
  WebkitTextFillColor: 'transparent',
};

const subtitleStyle: React.CSSProperties = {
  fontSize: '14px',
  color: '#9ca3af',
};

const errorContainerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  background: 'rgba(244, 63, 94, 0.1)',
  border: '1px solid rgba(244, 63, 94, 0.2)',
  padding: '12px 16px',
  borderRadius: '12px',
};

const errorTextStyle: React.CSSProperties = {
  fontSize: '13px',
  color: '#f43f5e',
  fontWeight: '500',
};

const formStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '18px',
};

const inputGroupStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
};

const labelStyle: React.CSSProperties = {
  fontSize: '12px',
  fontWeight: '600',
  color: '#9ca3af',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
};

const inputContainerStyle: React.CSSProperties = {
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
};

const inputIconStyle: React.CSSProperties = {
  position: 'absolute',
  left: '14px',
  color: '#6b7280',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  paddingLeft: '44px',
};

const switchContainerStyle: React.CSSProperties = {
  textAlign: 'center',
};

const switchTextStyle: React.CSSProperties = {
  fontSize: '13px',
  color: '#9ca3af',
};

const switchButtonStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: '#06b6d4',
  fontWeight: '600',
  cursor: 'pointer',
  padding: 0,
  fontFamily: 'inherit',
};

const hintStyle: React.CSSProperties = {
  fontSize: '12px',
  background: 'rgba(255, 255, 255, 0.03)',
  border: '1px solid rgba(255, 255, 255, 0.05)',
  padding: '10px',
  borderRadius: '8px',
  color: '#9ca3af',
  textAlign: 'center',
};
