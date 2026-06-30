import React, { useState, useEffect } from 'react';
import { Cpu, Zap, RefreshCw, Play, ChevronRight, Clock, Check } from 'lucide-react';

const API = 'http://127.0.0.1:8000/api/v1';
const authHeader = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('nexus_token')}` });

const sevColor = (s: string) => s === 'High' ? '#f43f5e' : s === 'Medium' ? '#f59e0b' : s === 'Low' ? '#10b981' : '#6b7280';
const riskColor = (r: string) => r === 'High' ? '#f43f5e' : r === 'Medium' ? '#f59e0b' : r === 'Low' ? '#10b981' : '#8b5cf6';
const approvalBadge = (a: string) => a === 'Manager' ? 'badge-cyan' : a === 'Executive' ? 'badge-amber' : 'badge-rose';

const SIM_SCENARIOS = [
  "What happens if we hire 10 engineers?",
  "What if we cut the budget by 20%?",
  "Simulate a market expansion into Europe",
  "What if we acquire a startup?",
  "Simulate a 30% increase in AI investment",
  "What if we launch Product X next quarter?",
];

const OPT_SCENARIOS = [
  "Scan for bottlenecks",
];

export const OptimizationSimCenter: React.FC = () => {
  const [scanResult, setScanResult] = useState<any>(null);
  const [simResult, setSimResult] = useState<any>(null);
  const [simHistory, setSimHistory] = useState<any[]>([]);
  const [optHistory, setOptHistory] = useState<any[]>([]);
  const [scenario, setScenario] = useState('');
  const [loading, setLoading] = useState(false);
  const [scanLoading, setScanLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'simulation' | 'optimization'>('simulation');

  const runScan = async () => {
    setScanLoading(true);
    const r = await fetch(`${API}/phase5/optimization/scan`, { method: 'POST', headers: authHeader() });
    if (r.ok) setScanResult(await r.json());
    const h = await fetch(`${API}/phase5/optimization/history`, { headers: authHeader() });
    if (h.ok) setOptHistory(await h.json());
    setScanLoading(false);
  };

  const runSim = async (s?: string) => {
    const sc = s || scenario;
    if (!sc.trim()) return;
    setScenario(sc);
    setLoading(true);
    setSimResult(null);
    const r = await fetch(`${API}/phase5/simulate/strategic`, {
      method: 'POST', headers: authHeader(), body: JSON.stringify({ scenario: sc })
    });
    if (r.ok) setSimResult(await r.json());
    const h = await fetch(`${API}/phase5/simulate/history`, { headers: authHeader() });
    if (h.ok) setSimHistory(await h.json());
    setLoading(false);
  };

  useEffect(() => {
    Promise.all([
      fetch(`${API}/phase5/simulate/history`, { headers: authHeader() }).then(r => r.ok ? r.json() : []),
      fetch(`${API}/phase5/optimization/history`, { headers: authHeader() }).then(r => r.ok ? r.json() : []),
    ]).then(([sh, oh]) => { setSimHistory(sh); setOptHistory(oh); });
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <Cpu size={28} color="#8b5cf6" />
        <div>
          <h2 style={{ fontSize: '22px', fontWeight: '800', margin: 0 }}>Enterprise Simulation & Optimization</h2>
          <p style={{ fontSize: '13px', color: '#9ca3af', margin: 0 }}>Strategic scenario simulation and autonomous efficiency optimization</p>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '4px', background: 'rgba(255,255,255,0.03)', padding: '4px', borderRadius: '10px', width: 'fit-content' }}>
        {[['simulation', '⚡ Strategic Simulation'], ['optimization', '🔧 Auto Optimization']].map(([key, label]) => (
          <button key={key} onClick={() => setActiveTab(key as any)} style={{
            padding: '8px 18px', borderRadius: '7px', border: 'none', fontSize: '12px', fontWeight: '600',
            background: activeTab === key ? 'rgba(139,92,246,0.2)' : 'transparent',
            color: activeTab === key ? '#c4b5fd' : '#9ca3af', cursor: 'pointer'
          }}>{label}</button>
        ))}
      </div>

      {/* SIMULATION TAB */}
      {activeTab === 'simulation' && (
        <>
          <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', gap: '10px' }}>
              <input value={scenario} onChange={e => setScenario(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && runSim()}
                placeholder="Enter strategic scenario: 'What if we hire 20 engineers?'"
                className="glass-input" style={{ flex: 1 }}
              />
              <button onClick={() => runSim()} disabled={loading} className="btn-primary" style={{ padding: '0 20px', whiteSpace: 'nowrap' }}>
                {loading ? 'Simulating...' : <><Play size={14} style={{ marginRight: 6 }} />Simulate</>}
              </button>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '11px', color: '#6b7280', fontWeight: '600', alignSelf: 'center' }}>SCENARIOS:</span>
              {SIM_SCENARIOS.map((s, i) => (
                <button key={i} onClick={() => runSim(s)} style={{ background: 'none', border: 'none', color: '#8b5cf6', cursor: 'pointer', fontSize: '11px', textDecoration: 'underline dotted' }}>{s}</button>
              ))}
            </div>
          </div>

          {simResult && (
            <div className="glass-panel animate-slide-up" style={{ padding: '26px', borderLeft: '4px solid #8b5cf6' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
                <span style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', color: '#a78bfa' }}>Strategic Simulation Results</span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <span style={{ padding: '3px 10px', borderRadius: '12px', fontSize: '10px', fontWeight: '700',
                    background: `${riskColor(simResult.risk_level)}22`, color: riskColor(simResult.risk_level) }}>
                    Risk: {simResult.risk_level}
                  </span>
                  <span className="badge badge-indigo" style={{ fontSize: '10px' }}>Approval: {simResult.approval_required}</span>
                </div>
              </div>

              <p style={{ fontSize: '15px', color: '#e5e7eb', lineHeight: '1.6', marginBottom: '16px' }}>{simResult.impact_description}</p>

              {simResult.results && Object.keys(simResult.results).length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '10px', marginBottom: '16px' }}>
                  {Object.entries(simResult.results).map(([k, v]: [string, any]) => (
                    <div key={k} style={{ padding: '12px', background: 'rgba(139,92,246,0.05)', border: '1px solid rgba(139,92,246,0.2)', borderRadius: '8px' }}>
                      <div style={{ fontSize: '10px', color: '#9ca3af', textTransform: 'uppercase', marginBottom: '4px' }}>{k.replace(/_/g, ' ')}</div>
                      <div style={{ fontSize: '15px', fontWeight: '700', color: '#c4b5fd' }}>{String(v)}</div>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ padding: '12px', background: 'rgba(16,185,129,0.05)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: '8px', fontSize: '13px', color: '#34d399' }}>
                <strong>Mitigation:</strong> {simResult.recommended_mitigation}
              </div>
            </div>
          )}

          {simHistory.length > 0 && (
            <div className="glass-panel" style={{ padding: '20px' }}>
              <h3 style={{ fontSize: '15px', fontWeight: '700', marginBottom: '14px' }}>Simulation History</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '280px', overflowY: 'auto' }}>
                {simHistory.map(s => (
                  <div key={s.id} style={{ padding: '12px', background: 'rgba(255,255,255,0.01)', borderRadius: '8px', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: '600', color: '#e5e7eb', marginBottom: '2px' }}>{s.scenario}</div>
                      <div style={{ fontSize: '11px', color: '#9ca3af' }}>{s.impact_description?.slice(0, 80)}...</div>
                    </div>
                    <span style={{ padding: '3px 8px', borderRadius: '10px', fontSize: '10px', fontWeight: '700', marginLeft: '10px', flexShrink: 0, background: `${riskColor(s.risk_level)}22`, color: riskColor(s.risk_level) }}>
                      {s.risk_level}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* OPTIMIZATION TAB */}
      {activeTab === 'optimization' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button onClick={runScan} disabled={scanLoading} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <RefreshCw size={14} className={scanLoading ? 'animate-spin' : ''} />
              {scanLoading ? 'Scanning...' : 'Run Optimization Scan'}
            </button>
          </div>

          {scanResult && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px' }}>
                {[
                  { label: 'Optimization Score', val: `${scanResult.optimization_score}/100`, col: scanResult.optimization_score > 70 ? '#10b981' : '#f59e0b' },
                  { label: 'Bottlenecks', val: scanResult.total_bottlenecks, col: '#f43f5e' },
                  { label: 'Projected Gain', val: scanResult.projected_total_gain, col: '#10b981' },
                  { label: 'Action Required', val: scanResult.approval_required?.length || 0, col: '#f59e0b' },
                ].map((k, i) => (
                  <div key={i} style={{ background: `${k.col}11`, border: `1px solid ${k.col}33`, padding: '14px', borderRadius: '10px', textAlign: 'center' }}>
                    <div style={{ fontSize: '20px', fontWeight: '800', color: k.col }}>{k.val}</div>
                    <div style={{ fontSize: '10px', color: '#9ca3af', textTransform: 'uppercase', marginTop: '4px' }}>{k.label}</div>
                  </div>
                ))}
              </div>

              <div className="glass-panel" style={{ padding: '20px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: '700', marginBottom: '14px' }}>Detected Bottlenecks</h3>
                {scanResult.bottlenecks.map((b: any, i: number) => {
                  const c = sevColor(b.severity);
                  return (
                    <div key={i} style={{ padding: '14px', marginBottom: '10px', background: `${c}08`, border: `1px solid ${c}33`, borderRadius: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                        <span style={{ fontSize: '13px', fontWeight: '700', color: c }}>{b.entity}</span>
                        <span style={{ fontSize: '10px', padding: '2px 8px', borderRadius: '10px', background: `${c}22`, color: c }}>{b.severity}</span>
                      </div>
                      <div style={{ fontSize: '12px', color: '#9ca3af' }}>Type: {b.type} · Current: {b.current_state} · Threshold: {b.threshold}</div>
                    </div>
                  );
                })}
              </div>

              <div className="glass-panel" style={{ padding: '20px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: '700', marginBottom: '14px' }}>Optimization Recommendations</h3>
                {scanResult.optimizations.map((opt: any, i: number) => (
                  <div key={i} style={{ padding: '14px', marginBottom: '10px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                      <h4 style={{ fontSize: '13px', fontWeight: '700', color: '#f3f4f6', margin: 0 }}>{opt.action}</h4>
                      <div style={{ display: 'flex', gap: '6px', flexShrink: 0, marginLeft: '10px' }}>
                        <span className={`badge ${approvalBadge(opt.approval_level)}`} style={{ fontSize: '9px' }}>{opt.approval_level}</span>
                        <span className="badge badge-emerald" style={{ fontSize: '9px' }}>{opt.expected_gain}</span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '10px', fontSize: '12px', color: '#9ca3af' }}>
                      <span>Type: {opt.type}</span>
                      <span>Effort: {opt.effort}</span>
                      {opt.auto_executable && <span style={{ color: '#10b981' }}>✓ Auto-executable</span>}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};
