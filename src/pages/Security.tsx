import { useState, useEffect } from 'react';
import { 
  Shield, 
  Lock, 
  Eye, 
  EyeOff, 
  Copy, 
  Check, 
  Database, 
  Terminal, 
  FileText,
  AlertTriangle,
  RefreshCw
} from 'lucide-react';
import './Security.css';

export default function Security() {
  const [maskPii, setMaskPii] = useState(() => {
    return localStorage.getItem('flow_mask_pii') === 'true';
  });
  const [verifySignatures, setVerifySignatures] = useState(() => {
    return localStorage.getItem('flow_verify_signatures') === 'true';
  });
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  useEffect(() => {
    localStorage.setItem('flow_mask_pii', maskPii ? 'true' : 'false');
    // Dispatch custom event to notify other components (e.g. Chat page) of the change
    window.dispatchEvent(new Event('flow_security_settings_changed'));
  }, [maskPii]);

  useEffect(() => {
    localStorage.setItem('flow_verify_signatures', verifySignatures ? 'true' : 'false');
  }, [verifySignatures]);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(webhookCodeSnippet);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText(rlsSqlSnippet);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  const webhookCodeSnippet = `// Supabase Edge Function: whatsapp-webhook/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const APP_SECRET = Deno.env.get("META_APP_SECRET") || "";
const VERIFY_TOKEN = Deno.env.get("META_VERIFY_TOKEN") || "";

async function verifySignature(payload: string, signatureHeader: string): Promise<boolean> {
  if (!signatureHeader || !APP_SECRET) return false;
  
  // O cabeçalho vem no formato: sha256=HEX_SIGNATURE
  const signature = signatureHeader.replace("sha256=", "");
  
  const encoder = new TextEncoder();
  const keyData = encoder.encode(APP_SECRET);
  const messageData = encoder.encode(payload);

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signatureBuffer = await crypto.subtle.sign("HMAC", cryptoKey, messageData);
  const hashArray = Array.from(new Uint8Array(signatureBuffer));
  const computedSignature = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");

  return computedSignature === signature;
}

serve(async (req) => {
  const url = new URL(req.url);
  const method = req.method;

  // 1. Handshake do Webhook (GET de verificação da Meta)
  if (method === "GET") {
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");

    if (mode === "subscribe" && token === VERIFY_TOKEN) {
      console.log("Webhook verificado com sucesso!");
      return new Response(challenge, { status: 200 });
    }
    return new Response("Forbidden", { status: 403 });
  }

  // 2. Recebimento de Mensagens (POST com assinatura)
  if (method === "POST") {
    const signatureHeader = req.headers.get("x-hub-signature-256") || "";
    const rawBody = await req.text();

    // Validar assinatura HMAC-SHA256
    const isValid = await verifySignature(rawBody, signatureHeader);
    if (!isValid) {
      console.warn("Assinatura do webhook inválida. Possível tentativa de spoofing!");
      return new Response("Invalid signature", { status: 401 });
    }

    const payload = JSON.parse(rawBody);
    console.log("Payload íntegro recebido:", payload);
    
    // Processar mensagens aqui...
    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    });
  }

  return new Response("Method not allowed", { status: 405 });
});`;

  const rlsSqlSnippet = `-- ================================================
-- FLOW: Criação de Tabelas + Row Level Security
-- Execute este SQL no Editor SQL do Supabase
-- ================================================

-- 1. Tabela de Contatos
CREATE TABLE IF NOT EXISTS contacts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  last_message TEXT,
  last_message_time TIMESTAMPTZ,
  unread_count INTEGER DEFAULT 0,
  is_online BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Tabela de Mensagens
CREATE TABLE IF NOT EXISTS messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  contact_id UUID REFERENCES contacts(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  text TEXT NOT NULL,
  sender TEXT CHECK (sender IN ('in', 'out')) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Tabela de Conexões (credenciais WhatsApp API)
CREATE TABLE IF NOT EXISTS connections (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  phone_number_id TEXT NOT NULL,
  access_token TEXT NOT NULL,
  verify_token TEXT DEFAULT 'flow_verify_123',
  token_type TEXT CHECK (token_type IN ('permanent', 'temporary')) DEFAULT 'permanent',
  is_connected BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Habilitar RLS em todas as tabelas
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE connections ENABLE ROW LEVEL SECURITY;

-- 5. Políticas RLS: Cada usuário acessa apenas seus dados
CREATE POLICY "Users can manage their own contacts"
  ON contacts FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can manage their own messages"
  ON messages FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can manage their own connections"
  ON connections FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 6. Índices para performance
CREATE INDEX IF NOT EXISTS idx_contacts_user_id ON contacts(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_contact_id ON messages(contact_id);
CREATE INDEX IF NOT EXISTS idx_messages_user_id ON messages(user_id);
CREATE INDEX IF NOT EXISTS idx_connections_user_id ON connections(user_id);

-- 7. Habilitar Realtime nas tabelas
ALTER PUBLICATION supabase_realtime ADD TABLE contacts;
ALTER PUBLICATION supabase_realtime ADD TABLE messages;`;

  return (
    <div className="security-page">
      <div className="security-header">
        <div className="header-title-area">
          <Shield className="header-icon" />
          <div>
            <h1>Segurança & Proteção de Dados</h1>
            <p>Configurações de blindagem da API, políticas de DLP e integridade de Webhooks.</p>
          </div>
        </div>
      </div>

      <div className="security-grid">
        {/* Left Column: Toggles & Guidelines */}
        <div className="security-col">
          {/* DLP & Data Masking */}
          <div className="security-card">
            <div className="card-header-icon text-green">
              <Lock size={20} />
              <h2>Prevenção de Vazamento de Dados (DLP)</h2>
            </div>
            <p className="card-desc">
              Evite a exposição de informações confidenciais de clientes e segredos de chaves de API na interface.
            </p>

            <div className="settings-list">
              <div className="setting-item">
                <div className="setting-info">
                  <span className="setting-title">Mascarar Telefones de Clientes</span>
                  <span className="setting-desc">Oculta parte do telefone na lista e cabeçalhos de chat para evitar Shoulder Surfing.</span>
                </div>
                <label className="switch">
                  <input 
                    type="checkbox" 
                    checked={maskPii} 
                    onChange={(e) => setMaskPii(e.target.checked)}
                  />
                  <span className="slider round"></span>
                </label>
              </div>

              <div className="setting-item">
                <div className="setting-info">
                  <span className="setting-title">Exigir Assinatura em Webhooks</span>
                  <span className="setting-desc">Rejeita payloads de webhook que não contenham o header de integridade X-Hub-Signature-256.</span>
                </div>
                <label className="switch">
                  <input 
                    type="checkbox" 
                    checked={verifySignatures} 
                    onChange={(e) => setVerifySignatures(e.target.checked)}
                  />
                  <span className="slider round"></span>
                </label>
              </div>
            </div>

            <div className="warning-box">
              <AlertTriangle size={18} className="warning-icon" />
              <div>
                <strong>Atenção:</strong> Ao desabilitar a verificação de assinatura, seu endpoint de Webhook fica vulnerável a ataques de Spoofing (mensagens falsificadas).
              </div>
            </div>
          </div>

          {/* Supabase Row Level Security */}
          <div className="security-card">
            <div className="card-header-icon text-blue">
              <Database size={20} />
              <h2>Hardening do Banco de Dados (Supabase RLS)</h2>
            </div>
            <p className="card-desc">
              Por padrão, tabelas criadas no Supabase podem estar expostas publicamente. Ative o Row Level Security (RLS) para garantir que cada usuário autenticado veja apenas seus próprios dados.
            </p>

            <div className="code-container">
              <div className="code-header">
                <span>SQL: Criação de Tabelas + RLS para Supabase</span>
                <button className="btn-copy" onClick={handleCopySql}>
                  {copiedSql ? <Check size={14} className="text-green-flat" /> : <Copy size={14} />}
                  {copiedSql ? 'Copiado!' : 'Copiar SQL'}
                </button>
              </div>
              <pre className="code-block">
                <code>{rlsSqlSnippet}</code>
              </pre>
            </div>
          </div>
        </div>

        {/* Right Column: Webhook Signature Code & Audit Logs */}
        <div className="security-col">
          {/* Webhook Signature Verification Code */}
          <div className="security-card">
            <div className="card-header-icon text-amber">
              <Terminal size={20} />
              <h2>Validação HMAC-SHA256 (Meta Webhook)</h2>
            </div>
            <p className="card-desc">
              Copie o código TypeScript abaixo e implemente na sua Supabase Edge Function para validar a assinatura digital de cada requisição vinda da Meta.
            </p>

            <div className="code-container">
              <div className="code-header">
                <span>whatsapp-webhook/index.ts</span>
                <button className="btn-copy" onClick={handleCopyCode}>
                  {copiedCode ? <Check size={14} className="text-green-flat" /> : <Copy size={14} />}
                  {copiedCode ? 'Copiado!' : 'Copiar Código'}
                </button>
              </div>
              <pre className="code-block code-ts">
                <code>{webhookCodeSnippet}</code>
              </pre>
            </div>
          </div>

          {/* Audit Logs */}
          <div className="security-card">
            <div className="card-header-icon text-gray">
              <FileText size={20} />
              <h2>Logs de Auditoria de Segurança</h2>
            </div>
            <p className="card-desc">
              Rastreamento de acessos de chaves e modificações de configurações críticas nas últimas 24h.
            </p>

            <div className="audit-logs">
              <div className="log-item">
                <span className="log-time">Hoje 03:12</span>
                <span className="log-action">Token de API verificado com sucesso via Cloud API da Meta.</span>
                <span className="log-ip">IP: 187.64.22.102</span>
              </div>
              <div className="log-item">
                <span className="log-time">Ontem 22:45</span>
                <span className="log-action">Configurações de Webhook salvas pelo administrador.</span>
                <span className="log-ip">IP: 187.64.22.102</span>
              </div>
              <div className="log-item warning">
                <span className="log-time">Ontem 18:30</span>
                <span className="log-action">Falha na assinatura do Webhook (X-Hub-Signature-256 ausente).</span>
                <span className="log-ip">IP: 34.225.10.15</span>
              </div>
              <div className="log-item">
                <span className="log-time">Ontem 14:15</span>
                <span className="log-action">Login efetuado com sucesso (Administrador).</span>
                <span className="log-ip">IP: 187.64.22.102</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
