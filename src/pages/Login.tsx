import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageSquare, Shield, Zap, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import './Login.css';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { user, loading, signIn } = useAuth();

  // If already authenticated, redirect to chat
  useEffect(() => {
    if (!loading && user) {
      navigate('/chat', { replace: true });
    }
  }, [user, loading, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    const { error } = await signIn(email, password);

    if (error) {
      setError(error);
      setIsLoading(false);
    }
    // On success, the auth state change will trigger the useEffect redirect
  };

  return (
    <div className="login-page">
      {/* Left Brand Panel */}
      <div className="login-brand">
        <div className="brand-content">
          <div className="brand-logo-big">FLOW</div>
          <p className="brand-tagline">
            Gerencie suas conversas do WhatsApp Business API com total controle e autonomia.
          </p>
          <div className="brand-features">
            <div className="brand-feature">
              <div className="brand-feature-icon">
                <MessageSquare size={18} />
              </div>
              <span>Chat em tempo real com histórico completo</span>
            </div>
            <div className="brand-feature">
              <div className="brand-feature-icon">
                <Shield size={18} />
              </div>
              <span>Integração oficial com a Meta Cloud API</span>
            </div>
            <div className="brand-feature">
              <div className="brand-feature-icon">
                <Zap size={18} />
              </div>
              <span>Infraestrutura própria, sem dependência SaaS</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="login-form-panel">
        <div className="login-form-container">
          <div className="login-form-header">
            <h1>Bem-vindo de volta</h1>
            <p>Acesse sua conta para gerenciar atendimentos</p>
          </div>

          {error && (
            <div className="login-error animate-fade-in">
              {error}
            </div>
          )}
          
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label htmlFor="login-email">E-mail</label>
              <input 
                id="login-email"
                type="email" 
                placeholder="seu@email.com" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isLoading}
              />
            </div>
            
            <div className="form-group">
              <label htmlFor="login-password">Senha</label>
              <div style={{position: 'relative'}}>
                <input 
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={isLoading}
                  style={{paddingRight: '2.5rem'}}
                />
                <button 
                  type="button" 
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute', 
                    right: '0.75rem', 
                    top: '50%', 
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--gray-400)',
                    display: 'flex',
                    padding: 0
                  }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            
            <button
              type="submit"
              className="btn btn-primary btn-lg login-btn"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
                  Entrando...
                </>
              ) : (
                'Entrar'
              )}
            </button>
          </form>

          <div className="login-footer">
            Powered by <strong>FLOW</strong> • WhatsApp Business API
          </div>
        </div>
      </div>
    </div>
  );
}
