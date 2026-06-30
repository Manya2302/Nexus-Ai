import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import {
  CheckCircle2, XCircle, RefreshCw, Shield, Lock,
  ChevronDown, ChevronUp, Zap, ToggleLeft, ToggleRight, Key,
  ExternalLink, Info
} from 'lucide-react';

interface Integration {
  id: number; name: string; platform_type: string; category: string;
  icon: string; description: string; status: string; health_status: string;
  is_enabled: boolean; last_validated_at: string | null;
  credential_count: number; has_credentials: boolean;
}

// ─── Per-platform config ─────────────────────────────────────────────────────
const PLATFORM_CONFIG: Record<string, {
  authType: 'google_oauth' | 'microsoft_oauth' | 'server_to_server' | 'api_key';
  fields: { key: string; label: string; placeholder: string; secret?: boolean; hint?: string }[];
  connectLabel?: string;
  setupHint: string;
}> = {
  google_calendar: {
    authType: 'google_oauth',
    fields: [
      { key: 'client_id', label: 'Client ID', placeholder: 'xxx.apps.googleusercontent.com', hint: 'From Google Cloud Console → Credentials' },
      { key: 'client_secret', label: 'Client Secret', placeholder: 'GOCSPX-xxx...', secret: true, hint: 'From the same OAuth 2.0 client' },
    ],
    connectLabel: 'Connect with Google',
    setupHint: 'Add http://localhost:8000/api/v1/oauth/google/callback as an Authorized Redirect URI in Google Cloud Console.',
  },
  gmail: {
    authType: 'google_oauth',
    fields: [
      { key: 'client_id', label: 'Client ID', placeholder: 'xxx.apps.googleusercontent.com', hint: 'From Google Cloud Console → Credentials' },
      { key: 'client_secret', label: 'Client Secret', placeholder: 'GOCSPX-xxx...', secret: true },
    ],
    connectLabel: 'Connect with Google',
    setupHint: 'Enable the Gmail API and add http://localhost:8000/api/v1/oauth/google/callback as a redirect URI.',
  },
  google_meet: {
    authType: 'google_oauth',
    fields: [
      { key: 'client_id', label: 'Client ID', placeholder: 'xxx.apps.googleusercontent.com', hint: 'From Google Cloud Console → Credentials' },
      { key: 'client_secret', label: 'Client Secret', placeholder: 'GOCSPX-xxx...', secret: true, hint: 'From the same OAuth 2.0 client' },
    ],
    connectLabel: 'Connect with Google',
    setupHint: 'Add http://localhost:8000/api/v1/oauth/google/callback as an Authorized Redirect URI in Google Cloud Console.',
  },
  microsoft_teams: {
    authType: 'microsoft_oauth',
    fields: [
      { key: 'tenant_id', label: 'Tenant ID', placeholder: 'Azure AD Tenant ID', hint: 'Azure Portal → Azure Active Directory → Overview' },
      { key: 'client_id', label: 'Client ID (App ID)', placeholder: 'Azure App Registration Client ID' },
      { key: 'client_secret', label: 'Client Secret', placeholder: 'Azure App Secret Value', secret: true },
    ],
    connectLabel: 'Connect with Microsoft',
    setupHint: 'Register an app in Azure Portal → App Registrations. Add http://localhost:8000/api/v1/oauth/microsoft/callback as a redirect URI.',
  },
  outlook: {
    authType: 'microsoft_oauth',
    fields: [
      { key: 'tenant_id', label: 'Tenant ID', placeholder: 'Azure AD Tenant ID' },
      { key: 'client_id', label: 'Client ID', placeholder: 'Azure App Client ID' },
      { key: 'client_secret', label: 'Client Secret', placeholder: 'Azure App Secret', secret: true },
    ],
    connectLabel: 'Connect with Microsoft',
    setupHint: 'Same Azure app registration works for Outlook. Add Mail.Send permission in API permissions.',
  },
  slack: {
    authType: 'api_key',
    fields: [
      { key: 'bot_token', label: 'Bot Token', placeholder: 'xoxb-...', secret: true, hint: 'From api.slack.com → Your App → OAuth & Permissions → Bot User OAuth Token' },
    ],
    setupHint: 'Create a Slack App at api.slack.com, add bot scopes (chat:write, channels:read), install to workspace, and copy the Bot Token.',
  },
  jira: {
    authType: 'api_key',
    fields: [
      { key: 'email', label: 'Account Email', placeholder: 'you@company.com', hint: 'Your Atlassian account email' },
      { key: 'api_token', label: 'API Token', placeholder: 'Paste Jira API token here', secret: true, hint: 'id.atlassian.com → API Tokens → Create' },
      { key: 'domain', label: 'Jira Domain', placeholder: 'yourcompany.atlassian.net' },
    ],
    setupHint: 'Generate an API token at id.atlassian.com/manage-profile/security/api-tokens.',
  },
};

const AGENTS = ['Calendar Agent', 'Meeting Agent', 'Email Agent', 'Analytics Agent', 'Decision Intelligence Agent'];

const statusColor = (s: string) => ({ connected: '#10b981', credentials_stored: '#f59e0b', error: '#f43f5e', disconnected: '#4b5563' }[s] || '#4b5563');
const statusLabel = (s: string) => ({ connected: 'Connected', credentials_stored: 'Tokens Stored', error: 'Error', disconnected: 'Disconnected' }[s] || s);

export const IntegrationsHub: React.FC = () => {
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [fieldValues, setFieldValues] = useState<Record<number, Record<string, string>>>({});
  const [showSecret, setShowSecret] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState<number | null>(null);
  const [validating, setValidating] = useState<number | null>(null);
  const [validResult, setValidResult] = useState<Record<number, any>>({});
  const [permissions, setPermissions] = useState<Record<number, any[]>>({});
  const [oauthStatus, setOauthStatus] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setIntegrations(await api.getIntegrations()); }
    catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Listen for OAuth popup messages
  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (e.data?.type === 'oauth_success') {
        setOauthStatus(prev => ({ ...prev, [expanded!]: 'success' }));
        load();
      } else if (e.data?.type === 'oauth_error') {
        setOauthStatus(prev => ({ ...prev, [expanded!]: `error: ${e.data.message}` }));
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [expanded, load]);

  const handleExpand = async (id: number) => {
    if (expanded === id) { setExpanded(null); return; }
    setExpanded(id);
    try {
      const perms = await api.getPermissions(id);
      setPermissions(prev => ({ ...prev, [id]: perms }));
    } catch {}
  };

  const handleSave = async (integ: Integration) => {
    const vals = fieldValues[integ.id] || {};
    if (!Object.keys(vals).length) return;
    setSaving(integ.id);
    try {
      await api.storeCredentials(integ.id, vals);
      await load();
    } catch (e: any) { alert(e.message); }
    finally { setSaving(null); }
  };

  const handleOAuth = async (integ: Integration, provider: 'google' | 'microsoft') => {
    try {
      const { url } = provider === 'google'
        ? await api.getGoogleOAuthUrl(integ.id)
        : await api.getMicrosoftOAuthUrl(integ.id);
      const popup = window.open(url, 'oauth_popup', 'width=520,height=640,scrollbars=yes');
      if (!popup) alert('Pop-up blocked! Please allow pop-ups for this site.');
    } catch (e: any) { alert(e.message); }
  };

  const handleValidate = async (id: number) => {
    setValidating(id);
    try {
      const r = await api.validateIntegration(id);
      setValidResult(prev => ({ ...prev, [id]: r }));
      await load();
    } catch (e: any) { setValidResult(prev => ({ ...prev, [id]: { status: 'error', error: e.message } })); }
    finally { setValidating(null); }
  };

  const handleToggle = async (id: number) => {
    try { await api.toggleIntegration(id); await load(); } catch (e: any) { alert(e.message); }
  };

  const handlePermission = async (integId: number, agent: string, granted: boolean) => {
    try {
      await api.updatePermission(integId, agent, 'full', granted);
      const p = await api.getPermissions(integId);
      setPermissions(prev => ({ ...prev, [integId]: p }));
    } catch {}
  };

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 300, color: '#6b7280' }}>
      <RefreshCw size={24} style={{ animation: 'spin 1s linear infinite' }} />
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 700, color: '#f3f4f6' }}>Integration Hub</h2>
          <p style={{ fontSize: 13, color: '#9ca3af', marginTop: 4 }}>Connect enterprise platforms. We guide you step-by-step — no OAuth expertise needed.</p>
        </div>
        <span style={{ fontSize: 12, color: '#10b981', background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)', padding: '6px 12px', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Shield size={12} /> AES-256 Encrypted
        </span>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12 }}>
        {[
          { label: 'Total', val: integrations.length, color: '#06b6d4' },
          { label: 'Connected', val: integrations.filter(i => i.status === 'connected').length, color: '#10b981' },
          { label: 'Tokens Stored', val: integrations.filter(i => i.has_credentials).length, color: '#f59e0b' },
          { label: 'Enabled', val: integrations.filter(i => i.is_enabled).length, color: '#6366f1' },
        ].map(s => (
          <div key={s.label} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', borderRadius: 12, padding: 16 }}>
            <div style={{ fontSize: 24, fontWeight: 800, color: s.color }}>{s.val}</div>
            <div style={{ fontSize: 12, color: '#9ca3af', marginTop: 4 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Integration Cards */}
      {integrations.map(integ => {
        const cfg = PLATFORM_CONFIG[integ.platform_type];
        if (!cfg) return null;
        const isOpen = expanded === integ.id;
        const vr = validResult[integ.id];
        const os = oauthStatus[integ.id];
        const isGoogle = cfg.authType === 'google_oauth';
        const isMicrosoft = cfg.authType === 'microsoft_oauth';
        const needsOAuth = isGoogle || isMicrosoft;

        return (
          <div key={integ.id} style={{ background: 'rgba(255,255,255,0.02)', border: `1px solid ${integ.status === 'connected' ? 'rgba(16,185,129,0.3)' : 'var(--border-color)'}`, borderRadius: 16, overflow: 'hidden', transition: 'border-color 0.3s' }}>

            {/* Card Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '18px 20px', cursor: 'pointer' }} onClick={() => handleExpand(integ.id)}>
              <span style={{ fontSize: 28 }}>{integ.icon}</span>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <h3 style={{ fontSize: 15, fontWeight: 700, color: '#f3f4f6' }}>{integ.name}</h3>
                  <span style={{ fontSize: 10, color: '#6b7280', background: 'rgba(255,255,255,0.05)', padding: '2px 7px', borderRadius: 4, textTransform: 'uppercase' }}>{integ.category}</span>
                  {integ.has_credentials && <span style={{ fontSize: 10, color: '#6366f1', background: 'rgba(99,102,241,0.1)', padding: '2px 7px', borderRadius: 4, display: 'flex', alignItems: 'center', gap: 3 }}><Key size={9} /> {integ.credential_count} keys</span>}
                </div>
                <p style={{ fontSize: 12, color: '#9ca3af', marginTop: 2 }}>{integ.description}</p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: statusColor(integ.status) }}>{statusLabel(integ.status)}</span>
                <button onClick={e => { e.stopPropagation(); if (integ.has_credentials) handleToggle(integ.id); }} style={{ background: 'none', border: 'none', cursor: integ.has_credentials ? 'pointer' : 'not-allowed', opacity: integ.has_credentials ? 1 : 0.4 }}>
                  {integ.is_enabled ? <ToggleRight size={24} color="#10b981" /> : <ToggleLeft size={24} color="#4b5563" />}
                </button>
                {isOpen ? <ChevronUp size={16} color="#6b7280" /> : <ChevronDown size={16} color="#6b7280" />}
              </div>
            </div>

            {/* Expanded Panel */}
            {isOpen && (
              <div style={{ borderTop: '1px solid var(--border-color)', padding: 24, display: 'flex', flexDirection: 'column', gap: 24 }}>

                {/* Setup Hint Banner */}
                <div style={{ display: 'flex', gap: 10, background: 'rgba(6,182,212,0.05)', border: '1px solid rgba(6,182,212,0.15)', borderRadius: 10, padding: '12px 16px' }}>
                  <Info size={16} color="#06b6d4" style={{ flexShrink: 0, marginTop: 1 }} />
                  <p style={{ fontSize: 12, color: '#9ca3af', lineHeight: 1.6 }}>{cfg.setupHint}</p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>

                  {/* ── Step-by-Step Credential Setup ── */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <h4 style={{ fontSize: 13, fontWeight: 700, color: '#f3f4f6', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Lock size={13} color="#f59e0b" />
                      {needsOAuth ? 'Step 1 — Enter App Credentials' : 'API Credentials'}
                    </h4>

                    {cfg.fields.map(f => (
                      <div key={f.key} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <label style={{ fontSize: 10, fontWeight: 700, color: '#6b7280', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 6 }}>
                          {f.label}
                          {f.hint && <span style={{ fontSize: 10, color: '#4b5563', fontWeight: 400, textTransform: 'none' }}>— {f.hint}</span>}
                        </label>
                        <div style={{ position: 'relative' }}>
                          <input
                            type={f.secret && !showSecret[`${integ.id}_${f.key}`] ? 'password' : 'text'}
                            placeholder={f.placeholder}
                            value={fieldValues[integ.id]?.[f.key] || ''}
                            onChange={e => setFieldValues(prev => ({ ...prev, [integ.id]: { ...(prev[integ.id] || {}), [f.key]: e.target.value } }))}
                            className="glass-input"
                            style={{ width: '100%', boxSizing: 'border-box', fontSize: 12, paddingRight: f.secret ? 36 : 12 }}
                          />
                          {f.secret && (
                            <button onClick={() => setShowSecret(p => ({ ...p, [`${integ.id}_${f.key}`]: !p[`${integ.id}_${f.key}`] }))} style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280', fontSize: 11 }}>
                              {showSecret[`${integ.id}_${f.key}`] ? '🙈' : '👁'}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}

                    {/* Save Credentials */}
                    <button onClick={() => handleSave(integ)} disabled={saving === integ.id} className="btn-secondary" style={{ fontSize: 12, padding: '9px 14px', display: 'flex', alignItems: 'center', gap: 6 }}>
                      {saving === integ.id ? <RefreshCw size={12} style={{ animation: 'spin 1s linear infinite' }} /> : <Lock size={12} />}
                      {saving === integ.id ? 'Encrypting & Saving...' : 'Save Encrypted'}
                    </button>

                    {/* ── OAuth Connect Button (Step 2 for Google/Microsoft) ── */}
                    {needsOAuth && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
                        <div style={{ height: 1, background: 'var(--border-color)' }} />
                        <p style={{ fontSize: 11, color: '#6b7280', fontWeight: 600 }}>STEP 2 — Authorize (opens a small popup)</p>
                        <button
                          onClick={() => handleOAuth(integ, isGoogle ? 'google' : 'microsoft')}
                          disabled={!integ.has_credentials}
                          style={{
                            display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.15)', cursor: integ.has_credentials ? 'pointer' : 'not-allowed', opacity: integ.has_credentials ? 1 : 0.5,
                            background: isGoogle ? '#fff' : '#0078d4', color: isGoogle ? '#1f1f1f' : '#fff', fontWeight: 700, fontSize: 13, width: '100%', justifyContent: 'center',
                          }}
                        >
                          {isGoogle ? '🔵' : '🟦'} {cfg.connectLabel}
                          <ExternalLink size={13} style={{ marginLeft: 'auto' }} />
                        </button>
                        {!integ.has_credentials && <p style={{ fontSize: 11, color: '#f59e0b' }}>⚠ Save credentials first (Step 1) to enable the connect button.</p>}
                        {os === 'success' && <p style={{ fontSize: 12, color: '#10b981', display: 'flex', alignItems: 'center', gap: 6 }}><CheckCircle2 size={14} /> Authorized! Click Test Connection below.</p>}
                        {os?.startsWith('error') && <p style={{ fontSize: 12, color: '#f43f5e' }}>❌ {os.replace('error: ', '')}</p>}
                      </div>
                    )}

                    {/* ── Validate / Test Connection (Step 3) ── */}
                    <div style={{ height: 1, background: 'var(--border-color)' }} />
                    <button onClick={() => handleValidate(integ.id)} disabled={!integ.has_credentials || validating === integ.id} className="btn-primary" style={{ fontSize: 12, padding: '9px 14px', display: 'flex', alignItems: 'center', gap: 6 }}>
                      {validating === integ.id ? <RefreshCw size={12} style={{ animation: 'spin 1s linear infinite' }} /> : <Zap size={12} />}
                      {needsOAuth ? 'Step 3 — Test Connection' : 'Test Connection'}
                    </button>

                    {/* Validation Result */}
                    {vr && (
                      <div style={{ background: vr.status === 'connected' ? 'rgba(16,185,129,0.05)' : 'rgba(244,63,94,0.05)', border: `1px solid ${vr.status === 'connected' ? 'rgba(16,185,129,0.2)' : 'rgba(244,63,94,0.2)'}`, borderRadius: 10, padding: 12, fontSize: 12 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: vr.status === 'connected' ? '#10b981' : '#f43f5e', marginBottom: 6 }}>
                          {vr.status === 'connected' ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                          {vr.status === 'connected' ? '✅ Connected & Verified' : '❌ Validation Failed'}
                        </div>
                        {vr.details && <p style={{ color: '#9ca3af', marginBottom: 4 }}>{vr.details}</p>}
                        {vr.error && <p style={{ color: '#f43f5e' }}>{vr.error}</p>}
                        {vr.permissions_granted?.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                            {vr.permissions_granted.map((p: string) => (
                              <span key={p} style={{ fontSize: 10, background: 'rgba(16,185,129,0.1)', color: '#10b981', padding: '2px 6px', borderRadius: 4 }}>{p}</span>
                            ))}
                          </div>
                        )}
                        {vr.response_time_ms && <p style={{ color: '#6b7280', marginTop: 4, fontSize: 11 }}>⏱ {vr.response_time_ms}ms</p>}
                      </div>
                    )}
                  </div>

                  {/* ── Agent Permission Matrix ── */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <h4 style={{ fontSize: 13, fontWeight: 700, color: '#f3f4f6', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Shield size={13} color="#6366f1" /> Agent Permissions
                    </h4>
                    <p style={{ fontSize: 11, color: '#6b7280', lineHeight: 1.5 }}>Control which agents can use this integration. Only authorized agents can access credentials.</p>
                    {AGENTS.map(agent => {
                      const granted = (permissions[integ.id] || []).some(p => p.agent_name === agent && p.is_granted);
                      return (
                        <div key={agent} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.02)', padding: '10px 14px', borderRadius: 10, border: '1px solid var(--border-color)' }}>
                          <span style={{ fontSize: 13, color: '#d1d5db' }}>{agent}</span>
                          <button onClick={() => handlePermission(integ.id, agent, !granted)} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: granted ? '#10b981' : '#4b5563', fontWeight: 600 }}>
                            {granted ? <CheckCircle2 size={16} color="#10b981" /> : <XCircle size={16} color="#4b5563" />}
                            {granted ? 'Authorized' : 'Denied'}
                          </button>
                        </div>
                      );
                    })}

                    {/* Quick Steps Summary */}
                    <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', borderRadius: 12, padding: 14, marginTop: 8 }}>
                      <p style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Quick Steps</p>
                      {(needsOAuth ? [
                        'Paste Client ID & Client Secret → Save',
                        `Click "${cfg.connectLabel}" → Sign in → Allow`,
                        'Click "Test Connection" to verify',
                        'Enable toggle to activate',
                      ] : cfg.authType === 'server_to_server' ? [
                        'Create Server-to-Server OAuth app in Zoom Marketplace',
                        'Paste Account ID, Client ID, Client Secret → Save',
                        'Click "Test Connection" to verify',
                        'Enable toggle to activate',
                      ] : [
                        'Paste your API credentials → Save',
                        'Click "Test Connection" to verify',
                        'Enable toggle to activate',
                      ]).map((step, i) => (
                        <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: '#06b6d4', minWidth: 16 }}>{i + 1}.</span>
                          <span style={{ fontSize: 11, color: '#9ca3af' }}>{step}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
