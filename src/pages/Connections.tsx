import { useState, useEffect } from 'react';
import { 
  Save, 
  RefreshCw, 
  CheckCircle2, 
  Webhook, 
  Shield, 
  Key,
  Globe,
  Eye,
  EyeOff,
  AlertTriangle
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import './Connections.css';

export default function Connections() {
  const { user } = useAuth();
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [verifyToken, setVerifyToken] = useState('flow_verify_123');
  const [tokenType, setTokenType] = useState<'permanent' | 'temporary'>('permanent');
  const [showAccessToken, setShowAccessToken] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // ── Load existing connection from Supabase ──
  useEffect(() => {
    if (!user) return;

    const fetchConnection = async () => {
      setLoadingData(true);
      const { data, error } = await supabase
        .from('connections')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (!error && data) {
        setPhoneNumberId(data.phone_number_id || '');
        setAccessToken(data.access_token || '');
        setVerifyToken(data.verify_token || 'flow_verify_123');
        setTokenType(data.token_type || 'permanent');
        setIsConnected(data.is_connected || false);
      }
      setLoadingData(false);
    };

    fetchConnection();
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setIsSaving(true);
    setSaveMessage(null);

    const connectionData = {
      user_id: user.id,
      phone_number_id: phoneNumberId,
      access_token: accessToken,
      verify_token: verifyToken,
      token_type: tokenType,
      is_connected: true,
    };

    const { error } = await supabase
      .from('connections')
      .upsert(connectionData, { onConflict: 'user_id' });

    if (error) {
      setSaveMessage({ type: 'error', text: 'Erro ao salvar configurações: ' + error.message });
    } else {
      setIsConnected(true);
      setSaveMessage({ type: 'success', text: 'Configurações salvas com sucesso!' });
    }

    setIsSaving(false);
    // Clear message after 3 seconds
    setTimeout(() => setSaveMessage(null), 3000);
  };

  const handleTest = async () => {
    setIsTesting(true);
    // Simulate API test (in production, this would call the Meta API)
    setTimeout(() => {
      setIsConnected(true);
      setIsTesting(false);
    }, 1500);
  };

  if (loadingData) {
    return (
      <div className="conn-page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '50vh' }}>
        <span style={{ color: 'var(--gray-400)', fontSize: '0.875rem' }}>Carregando configurações...</span>
      </div>
    );
  }

  return (
    <div className="conn-page">
      <div className="conn-header">
        <h1>Conexões</h1>
        <p>Configure e gerencie a integração com a API Oficial do WhatsApp (Meta/Cloud API)</p>
      </div>

      <div className="conn-grid">
        {/* ── Main Config Card ── */}
        <div className="card">
          <div className="conn-status-row">
            <div className="conn-status-left">
              <h2>Credenciais da API</h2>
              <p>Configure suas credenciais da Meta Cloud API</p>
            </div>
            <div className={`status-badge ${isConnected ? 'connected' : 'disconnected'}`}>
              <div className="status-dot" />
              {isConnected ? 'Conectado' : 'Desconectado'}
            </div>
          </div>

          {saveMessage && (
            <div className="animate-fade-in" style={{
              display: 'flex',
              gap: '0.5rem',
              background: saveMessage.type === 'success' ? 'var(--green-50)' : '#fef2f2',
              border: `1px solid ${saveMessage.type === 'success' ? 'var(--green-200)' : '#fecaca'}`,
              color: saveMessage.type === 'success' ? 'var(--green-700)' : '#991b1b',
              padding: '0.625rem 0.875rem',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.8125rem',
              marginBottom: '1rem',
              fontWeight: 500,
            }}>
              {saveMessage.type === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
              {saveMessage.text}
            </div>
          )}

          <form onSubmit={handleSave}>
            <div className="form-group">
              <label htmlFor="phone-id">Phone Number ID</label>
              <input 
                id="phone-id"
                type="text" 
                placeholder="Ex: 104234567890123" 
                value={phoneNumberId}
                onChange={(e) => setPhoneNumberId(e.target.value)}
                required
              />
              <p className="form-hint">Identificador numérico do seu telefone no painel da Meta.</p>
            </div>

            <div className="form-group">
              <label>Tipo de Token de Acesso</label>
              <div className="token-type-selector" style={{display: 'flex', gap: '1rem', marginBottom: '0.75rem'}}>
                <label style={{display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 'normal', cursor: 'pointer', margin: 0}}>
                  <input 
                    type="radio" 
                    name="token-type" 
                    value="permanent" 
                    checked={tokenType === 'permanent'} 
                    onChange={() => setTokenType('permanent')}
                    style={{width: 'auto'}}
                  />
                  Token de Sistema (Permanente)
                </label>
                <label style={{display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 'normal', cursor: 'pointer', margin: 0}}>
                  <input 
                    type="radio" 
                    name="token-type" 
                    value="temporary" 
                    checked={tokenType === 'temporary'} 
                    onChange={() => setTokenType('temporary')}
                    style={{width: 'auto'}}
                  />
                  Token de Usuário (Temporário)
                </label>
              </div>

              <label htmlFor="access-token">Token de Acesso</label>
              <div style={{position: 'relative', display: 'flex', alignItems: 'center'}}>
                <input 
                  id="access-token"
                  type={showAccessToken ? 'text' : 'password'}
                  placeholder="EAA..." 
                  value={accessToken}
                  onChange={(e) => setAccessToken(e.target.value)}
                  required
                  style={{
                    fontFamily: 'monospace', 
                    fontSize: '0.8125rem',
                    paddingRight: '2.5rem'
                  }}
                />
                <button 
                  type="button" 
                  onClick={() => setShowAccessToken(!showAccessToken)}
                  style={{
                    position: 'absolute', 
                    right: '0.75rem', 
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--gray-400)',
                    display: 'flex',
                    padding: 0
                  }}
                  title={showAccessToken ? "Ocultar Token" : "Exibir Token"}
                >
                  {showAccessToken ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              
              {tokenType === 'temporary' && (
                <div className="conn-warning-box animate-fade-in" style={{
                  display: 'flex',
                  gap: '0.5rem',
                  background: '#fffbeb',
                  border: '1px solid #fde68a',
                  color: '#b45309',
                  padding: '0.625rem 0.875rem',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.75rem',
                  marginTop: '0.5rem',
                  alignItems: 'flex-start'
                }}>
                  <AlertTriangle size={14} style={{color: '#d97706', flexShrink: 0, marginTop: '2px'}} />
                  <div>
                    <strong>Aviso de Segurança:</strong> Tokens temporários expiram em 24 horas. Para produção, gere um <strong>Token de Usuário do Sistema Permanente</strong> no Gerenciador de Negócios da Meta.
                  </div>
                </div>
              )}
              
              {accessToken && !accessToken.startsWith('EAA') && (
                <div className="conn-warning-box animate-fade-in" style={{
                  display: 'flex',
                  gap: '0.5rem',
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#991b1b',
                  padding: '0.625rem 0.875rem',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.75rem',
                  marginTop: '0.5rem',
                  alignItems: 'flex-start'
                }}>
                  <AlertTriangle size={14} style={{color: '#dc2626', flexShrink: 0, marginTop: '2px'}} />
                  <div>
                    <strong>Formato Inválido:</strong> Os tokens oficiais da Meta Cloud API geralmente iniciam com prefixo "EAA...". Verifique se copiou a chave completa.
                  </div>
                </div>
              )}

              <p className="form-hint">Chave de autorização Bearer para comunicação direta com a API da Meta.</p>
            </div>

            <div className="form-group">
              <label htmlFor="verify-token">Webhook Verify Token</label>
              <input 
                id="verify-token"
                type="text" 
                value={verifyToken}
                onChange={(e) => setVerifyToken(e.target.value)}
                required
              />
              <p className="form-hint">Token de verificação que será validado pela Meta ao configurar o webhook.</p>
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={isSaving}>
                <Save size={16} />
                {isSaving ? 'Salvando...' : 'Salvar Configurações'}
              </button>
              <button 
                type="button" 
                className="btn btn-outline" 
                onClick={handleTest}
                disabled={isTesting}
              >
                <RefreshCw size={16} className={isTesting ? 'spin' : ''} style={isTesting ? {animation: 'spin 1s linear infinite'} : {}} />
                {isTesting ? 'Testando...' : 'Testar Conexão'}
              </button>
            </div>
          </form>
        </div>

        {/* ── Webhook Card ── */}
        <div className="card webhook-card">
          <h2>
            <Webhook size={18} />
            Webhook
          </h2>
          <p className="webhook-desc">
            Copie a URL abaixo e cole no painel de desenvolvedor da Meta para receber mensagens em tempo real.
          </p>
          
          <span className="webhook-url-label">Callback URL</span>
          <div className="webhook-url-box">
            https://qcmbysyknmdtasrvfkho.supabase.co/functions/v1/whatsapp-webhook
          </div>
          
          <div className="webhook-ready">
            <CheckCircle2 size={16} />
            Pronto para receber mensagens
          </div>
        </div>

        {/* ── Info Cards ── */}
        <div className="conn-info-row">
          <div className="card info-card">
            <div className="info-card-icon green">
              <Shield size={20} />
            </div>
            <div>
              <h4>API Oficial</h4>
              <p>Integração direta com a Cloud API v17.0 da Meta para máxima confiabilidade.</p>
            </div>
          </div>

          <div className="card info-card">
            <div className="info-card-icon blue">
              <Key size={20} />
            </div>
            <div>
              <h4>Autenticação Bearer</h4>
              <p>Requisições HTTP autenticadas com Bearer Token para segurança das mensagens.</p>
            </div>
          </div>

          <div className="card info-card">
            <div className="info-card-icon amber">
              <Globe size={20} />
            </div>
            <div>
              <h4>Webhook HTTPS</h4>
              <p>Endpoint público com HTTPS fornecido pelas Edge Functions do Supabase.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
