import React, { useState, useEffect } from 'react';
import { Globe, TrendingUp, AlertTriangle, Zap, RefreshCw, Target, ChevronRight } from 'lucide-react';

const API = 'http://127.0.0.1:8000/api/v1';
const authHeader = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('nexus_token')}` });

const impactColor = (l: string) => l === 'Critical' ? '#f43f5e' : l === 'High' ? '#f97316' : l === 'Medium' ? '#f59e0b' : '#10b981';
const catIcon: Record<string, string> = {
  Competitor: '🏢', 'Market Trend': '📈', Technology: '⚡', Regulatory: '⚖️', Economic: '💰', Opportunity: '🚀'
};

const THREAT_TEMPLATES = [
  "What emerging competitor threats should we monitor?",
  "How is the AI market evolving?",
  "What regulatory changes affect us?",
  "Where are the biggest growth opportunities?",
];

export const MarketIntelligence: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [query, setQuery] = useState('');
  const [analysis, setAnalysis] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'signals' | 'opportunities' | 'threats'>('signals');

  const load = async (refresh = false) => {
    setLoading(true);
    const r = await fetch(`${API}/phase5/market/signals?refresh=${refresh}`, { headers: authHeader() });
    if (r.ok) setData(await r.json());
    setLoading(false);
  };

  const analyze = async (q?: string) => {
    const query_text = q || query;
    if (!query_text.trim()) return;
    setQuery(query_text);
    setAnalyzing(true);
    const r = await fetch(`${API}/phase5/market/analyze`, {
      method: 'POST', headers: authHeader(), body: JSON.stringify({ query: query_text })
    });
    if (r.ok) setAnalysis(await r.json());
    setAnalyzing(false);
  };

  useEffect(() => { load(); }, []);

  const tabs = [
    { key: 'signals', label: '📡 All Signals' },
    { key: 'opportunities', label: '🚀 Opportunities' },
    { key: 'threats', label: '⚠️ Threats' },
  ] as const;

  const activeSignals = activeTab === 'opportunities' ? data?.opportunities : activeTab === 'threats' ? data?.threats : data?.signals;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Globe size={28} color="#06b6d4" />
          <div>
            <h2 style={{ fontSize: '22px', fontWeight: '800', margin: 0 }}>Market Intelligence Center</h2>
            <p style={{ fontSize: '13px', color: '#9ca3af', margin: 0 }}>External market awareness — competitors, trends, threats, and opportunities</p>
          </div>
        </div>
        <button onClick={() => load(true)} disabled={loading} className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh Intelligence
        </button>
      </div>

      {/* Market Heat Score */}
      {data && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '12px' }}>
          {[
            { label: 'Market Heat', val: `${data.market_heat_score}%`, col: data.market_heat_score > 70 ? '#f43f5e' : '#f59e0b' },
            { label: 'Total Signals', val: data.total_signals, col: '#06b6d4' },
            { label: 'Critical Alerts', val: data.critical_alerts, col: '#f43f5e' },
            { label: 'High Alerts', val: data.high_alerts, col: '#f97316' },
            { label: 'Opportunities', val: data.opportunities?.length || 0, col: '#10b981' },
          ].map((k, i) => (
            <div key={i} style={{ background: `${k.col}11`, border: `1px solid ${k.col}33`, padding: '14px', borderRadius: '10px', textAlign: 'center' }}>
              <div style={{ fontSize: '24px', fontWeight: '800', color: k.col }}>{k.val}</div>
              <div style={{ fontSize: '11px', color: '#9ca3af', textTransform: 'uppercase', marginTop: '4px' }}>{k.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Threat Analyzer */}
      <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <h3 style={{ fontSize: '14px', fontWeight: '700', marginBottom: '4px' }}>🔍 Competitive Intelligence Analyzer</h3>
        <div style={{ display: 'flex', gap: '10px' }}>
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && analyze()}
            placeholder="Ask: 'What competitor threats should we monitor?'"
            className="glass-input" style={{ flex: 1 }}
          />
          <button onClick={() => analyze()} disabled={analyzing} className="btn-primary" style={{ padding: '0 20px', whiteSpace: 'nowrap' }}>
            {analyzing ? 'Analyzing...' : 'Analyze'}
          </button>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {THREAT_TEMPLATES.map((t, i) => (
            <button key={i} onClick={() => analyze(t)}
              style={{ background: 'none', border: 'none', color: '#06b6d4', cursor: 'pointer', fontSize: '12px', textDecoration: 'underline dotted' }}>{t}</button>
          ))}
        </div>

        {analysis && (
          <div style={{ marginTop: '8px', padding: '16px', background: 'rgba(6,182,212,0.05)', border: '1px solid rgba(6,182,212,0.2)', borderRadius: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', color: '#06b6d4', textTransform: 'uppercase' }}>Strategic Analysis</span>
              <span className={`badge badge-${analysis.urgency === 'Critical' ? 'rose' : 'amber'}`} style={{ fontSize: '10px' }}>Urgency: {analysis.urgency}</span>
            </div>
            <p style={{ fontSize: '14px', color: '#e5e7eb', lineHeight: '1.6', marginBottom: '12px' }}>{analysis.strategic_response}</p>
            {analysis.relevant_signals?.map((s: any, i: number) => (
              <div key={i} style={{ padding: '10px', background: 'rgba(0,0,0,0.2)', borderRadius: '6px', marginBottom: '6px', fontSize: '12px', color: '#9ca3af' }}>
                <span style={{ color: impactColor(s.impact_level), fontWeight: '700' }}>{s.impact_level}</span> — {s.title}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '4px', background: 'rgba(255,255,255,0.03)', padding: '4px', borderRadius: '10px', width: 'fit-content' }}>
        {tabs.map(tab => (
          <button key={tab.key} onClick={() => setActiveTab(tab.key)} style={{
            padding: '8px 16px', borderRadius: '7px', border: 'none', fontSize: '12px', fontWeight: '600',
            background: activeTab === tab.key ? 'rgba(6,182,212,0.2)' : 'transparent',
            color: activeTab === tab.key ? '#22d3ee' : '#9ca3af', cursor: 'pointer'
          }}>{tab.label}</button>
        ))}
      </div>

      {/* Signals Grid */}
      {data && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {activeTab === 'opportunities' ? (
            // Opportunity cards
            (data.opportunities || []).map((o: any) => (
              <div key={o.id} style={{ padding: '18px', borderRadius: '10px', background: 'rgba(16,185,129,0.05)', border: '1px solid rgba(16,185,129,0.25)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                  <div>
                    <span className="badge badge-emerald" style={{ fontSize: '10px', marginBottom: '4px', display: 'inline-block' }}>{o.category}</span>
                    <h4 style={{ fontSize: '15px', fontWeight: '700', color: '#34d399', margin: 0 }}>{o.title}</h4>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '20px', fontWeight: '800', color: '#10b981' }}>{o.expected_revenue_impact}</div>
                    <div style={{ fontSize: '11px', color: '#9ca3af' }}>Revenue Impact</div>
                  </div>
                </div>
                <p style={{ fontSize: '13px', color: '#d1fae5', marginBottom: '10px' }}>{o.description}</p>
                <div style={{ display: 'flex', gap: '10px', fontSize: '12px', color: '#9ca3af' }}>
                  <span>Confidence: <strong style={{ color: '#10b981' }}>{o.confidence}%</strong></span>
                  <span>Effort: <strong style={{ color: '#f59e0b' }}>{o.effort_level}</strong></span>
                  <span>Timeline: <strong style={{ color: '#06b6d4' }}>{o.timeframe}</strong></span>
                </div>
              </div>
            ))
          ) : (
            // Signal/Threat cards
            (activeSignals || []).map((s: any) => {
              const col = impactColor(s.impact_level);
              return (
                <div key={s.id} style={{ padding: '18px', borderRadius: '10px', background: `${col}08`, border: `1px solid ${col}33` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <span>{catIcon[s.category] || '📡'}</span>
                        <span style={{ fontSize: '11px', color: '#9ca3af', fontWeight: '600', textTransform: 'uppercase' }}>{s.category}</span>
                        <span style={{ fontSize: '11px', color: '#6b7280' }}>· {s.source}</span>
                      </div>
                      <h4 style={{ fontSize: '14px', fontWeight: '700', color: col, margin: 0 }}>{s.title}</h4>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: '12px' }}>
                      <div style={{ fontSize: '22px', fontWeight: '800', color: col }}>{s.impact_probability}%</div>
                      <div style={{ fontSize: '10px', color: '#9ca3af' }}>Impact Prob.</div>
                    </div>
                  </div>
                  <p style={{ fontSize: '13px', color: '#d1d5db', marginBottom: '10px' }}>{s.description}</p>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
                    <ChevronRight size={14} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
                    <p style={{ fontSize: '12px', color: '#34d399', margin: 0 }}>{s.recommended_action}</p>
                  </div>
                  {s.tags?.length > 0 && (
                    <div style={{ display: 'flex', gap: '6px', marginTop: '8px', flexWrap: 'wrap' }}>
                      {s.tags.map((t: string, i: number) => (
                        <span key={i} className="badge badge-indigo" style={{ fontSize: '9px' }}>{t}</span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
