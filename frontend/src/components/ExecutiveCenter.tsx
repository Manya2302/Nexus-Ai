import React, { useState, useEffect } from 'react';
import { Heart, AlertTriangle, RefreshCw, Shield, Zap, Activity, FileText, Star } from 'lucide-react';

const API = 'http://127.0.0.1:8000/api/v1';
const authHeader = () => ({ Authorization: `Bearer ${localStorage.getItem('nexus_token')}` });

const burnoutColor = (b: string) =>
  b === 'Critical' ? '#f43f5e' : b === 'High' ? '#f97316' : b === 'Medium' ? '#f59e0b' : '#10b981';

const scoreColor = (s: number) => s >= 80 ? '#10b981' : s >= 60 ? '#f59e0b' : '#f43f5e';

export const ExecutiveCommandCenter: React.FC = () => {
  const [briefing, setBriefing] = useState<any>(null);
  const [workforce, setWorkforce] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [activeSection, setActiveSection] = useState<'briefing' | 'workforce'>('briefing');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [br, wf] = await Promise.all([
        fetch(`${API}/intelligence/health/briefing/latest`, { headers: authHeader() }).then(r => r.ok ? r.json() : null),
        fetch(`${API}/intelligence/workforce/health`, { headers: authHeader() }).then(r => r.ok ? r.json() : null),
      ]);
      if (br) setBriefing(br);
      if (wf) setWorkforce(wf);
    } catch {}
    setLoading(false);
  };

  const generateBriefing = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/intelligence/health/briefing`, { method: 'POST', headers: authHeader() });
      if (r.ok) setBriefing(await r.json());
    } catch {}
    setLoading(false);
  };

  useEffect(() => { loadAll(); }, []);

  const healthStatusColor = (s: string) =>
    s === 'Excellent' ? '#10b981' : s === 'Healthy' ? '#34d399' : s === 'At Risk' ? '#f59e0b' : '#f43f5e';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Star size={28} color="#f59e0b" />
          <div>
            <h2 style={{ fontSize: '22px', fontWeight: '800', margin: 0 }}>Executive Command Center</h2>
            <p style={{ fontSize: '13px', color: '#9ca3af', margin: 0 }}>Autonomous executive briefings, workforce health, and enterprise health score</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button onClick={generateBriefing} disabled={loading} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
            <FileText size={14} /> Generate Briefing
          </button>
          <button onClick={loadAll} disabled={loading} className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Enterprise Health Score */}
      {briefing && (
        <div style={{ background: 'linear-gradient(135deg, rgba(139,92,246,0.15) 0%, rgba(6,182,212,0.1) 100%)', border: '1px solid rgba(139,92,246,0.3)', borderRadius: '16px', padding: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '20px' }}>
            <div>
              <div style={{ fontSize: '12px', color: '#a78bfa', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>Enterprise Health Score</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                <span style={{ fontSize: '64px', fontWeight: '900', color: scoreColor(briefing.health_score), lineHeight: '1' }}>{briefing.health_score}</span>
                <span style={{ fontSize: '24px', color: '#6b7280' }}>/100</span>
              </div>
              <span style={{ padding: '6px 16px', borderRadius: '20px', fontSize: '13px', fontWeight: '700', background: `${healthStatusColor(briefing.health_status)}22`, color: healthStatusColor(briefing.health_status), border: `1px solid ${healthStatusColor(briefing.health_status)}44`, display: 'inline-block', marginTop: '8px' }}>
                {briefing.health_status}
              </span>
            </div>
            {/* Component score radials */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
              {briefing.health_components && Object.entries(briefing.health_components).map(([key, val]: [string, any]) => (
                <div key={key} style={{ textAlign: 'center', minWidth: '80px' }}>
                  <div style={{ fontSize: '18px', fontWeight: '800', color: scoreColor(val) }}>{val}</div>
                  <div style={{ fontSize: '9px', color: '#6b7280', textTransform: 'uppercase', marginTop: '2px' }}>
                    {key.replace('_health', '').replace('_', ' ')}
                  </div>
                  <div style={{ width: '100%', height: '4px', background: 'rgba(255,255,255,0.05)', borderRadius: '2px', marginTop: '4px', overflow: 'hidden' }}>
                    <div style={{ width: `${val}%`, height: '100%', background: scoreColor(val) }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '4px', background: 'rgba(255,255,255,0.03)', padding: '4px', borderRadius: '10px', width: 'fit-content' }}>
        {(['briefing', 'workforce'] as const).map(tab => (
          <button key={tab} onClick={() => setActiveSection(tab)} style={{
            padding: '8px 20px', borderRadius: '7px', border: 'none', fontSize: '13px', fontWeight: '600',
            background: activeSection === tab ? 'rgba(139,92,246,0.2)' : 'transparent',
            color: activeSection === tab ? '#c4b5fd' : '#9ca3af', cursor: 'pointer'
          }}>
            {tab === 'briefing' ? '📋 Executive Briefing' : '👥 Workforce Health'}
          </button>
        ))}
      </div>

      {/* Briefing Panel */}
      {activeSection === 'briefing' && briefing && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Executive Summary */}
          <div style={{ background: 'rgba(99,102,241,0.05)', border: '1px solid rgba(99,102,241,0.2)', padding: '20px', borderRadius: '12px' }}>
            <h3 style={{ fontSize: '14px', color: '#818cf8', textTransform: 'uppercase', marginBottom: '8px' }}>Executive Summary</h3>
            <p style={{ fontSize: '14px', color: '#e5e7eb', lineHeight: '1.7' }}>{briefing.executive_summary}</p>
            <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '10px' }}>Generated: {new Date(briefing.generated_at).toLocaleString()}</div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            {/* Key Risks */}
            {briefing.key_risks?.length > 0 && (
              <div className="glass-panel" style={{ padding: '20px' }}>
                <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#f87171', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <AlertTriangle size={16} /> Key Risks
                </h3>
                {briefing.key_risks.map((r: any, i: number) => (
                  <div key={i} style={{ marginBottom: '12px', padding: '12px', background: 'rgba(248,113,113,0.05)', borderRadius: '8px', border: '1px solid rgba(248,113,113,0.2)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span style={{ fontSize: '13px', fontWeight: '700', color: '#f87171' }}>{r.title}</span>
                      <span className="badge badge-rose" style={{ fontSize: '9px' }}>{r.level}</span>
                    </div>
                    <p style={{ fontSize: '12px', color: '#9ca3af', margin: 0 }}>{r.recommendation}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Growth Opportunities */}
            {briefing.growth_opportunities?.length > 0 && (
              <div className="glass-panel" style={{ padding: '20px' }}>
                <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#34d399', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Zap size={16} /> Growth Opportunities
                </h3>
                {briefing.growth_opportunities.map((opp: string, i: number) => (
                  <div key={i} style={{ marginBottom: '8px', padding: '12px', background: 'rgba(52,211,153,0.05)', borderRadius: '8px', border: '1px solid rgba(52,211,153,0.2)' }}>
                    <p style={{ fontSize: '13px', color: '#d1fae5', margin: 0 }}>{opp}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Resource Issues */}
            {briefing.resource_issues?.length > 0 && (
              <div className="glass-panel" style={{ padding: '20px' }}>
                <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#f59e0b', marginBottom: '12px' }}>⚡ Resource Issues</h3>
                {briefing.resource_issues.map((issue: string, i: number) => (
                  <div key={i} style={{ marginBottom: '8px', padding: '12px', background: 'rgba(245,158,11,0.05)', borderRadius: '8px', border: '1px solid rgba(245,158,11,0.2)' }}>
                    <p style={{ fontSize: '13px', color: '#fde68a', margin: 0 }}>{issue}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Project Delays */}
            {briefing.project_delays?.length > 0 && (
              <div className="glass-panel" style={{ padding: '20px' }}>
                <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#f97316', marginBottom: '12px' }}>🚧 Project Delays</h3>
                {briefing.project_delays.map((p: any, i: number) => (
                  <div key={i} style={{ marginBottom: '8px', padding: '12px', background: 'rgba(249,115,22,0.05)', borderRadius: '8px', border: '1px solid rgba(249,115,22,0.2)' }}>
                    <span style={{ fontSize: '13px', fontWeight: '700', color: '#fdba74' }}>{p.name}</span>
                    <span className="badge badge-amber" style={{ marginLeft: 8, fontSize: '9px' }}>{p.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Workforce Panel */}
      {activeSection === 'workforce' && workforce && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ padding: '16px', borderRadius: '10px', background: workforce.org_health_status === 'Healthy' ? 'rgba(16,185,129,0.05)' : 'rgba(249,115,22,0.05)', border: `1px solid ${workforce.org_health_status === 'Healthy' ? 'rgba(16,185,129,0.2)' : 'rgba(249,115,22,0.2)'}` }}>
            <p style={{ fontSize: '13px', color: workforce.org_health_status === 'Healthy' ? '#34d399' : '#fdba74', margin: 0 }}>
              {workforce.summary} — <strong>{workforce.total_employees_monitored}</strong> employees monitored across {workforce.workforce_data.length / 4 | 0} teams.
            </p>
          </div>

          {workforce.critical_alerts?.length > 0 && (
            <div className="glass-panel" style={{ padding: '20px', borderLeft: '4px solid #f43f5e' }}>
              <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#f87171', marginBottom: '12px' }}>🚨 Critical Alerts</h3>
              {workforce.critical_alerts.map((a: any, i: number) => (
                <div key={i} style={{ marginBottom: '10px', padding: '12px', background: 'rgba(248,113,113,0.05)', borderRadius: '8px' }}>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '4px' }}>
                    <span style={{ fontSize: '13px', fontWeight: '700', color: '#fca5a5' }}>{a.team}</span>
                    <span className="badge badge-rose" style={{ fontSize: '9px' }}>{a.burnout_risk} Burnout</span>
                  </div>
                  <p style={{ fontSize: '12px', color: '#9ca3af', margin: 0 }}>{a.recommendation}</p>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '12px' }}>
            {workforce.workforce_data.map((emp: any, i: number) => {
              const bc = burnoutColor(emp.burnout_risk);
              return (
                <div key={i} style={{ padding: '16px', borderRadius: '10px', background: `${bc}08`, border: `1px solid ${bc}33` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: '700', color: '#f3f4f6' }}>{emp.employee}</div>
                      <div style={{ fontSize: '11px', color: '#6b7280' }}>{emp.team}</div>
                    </div>
                    <span style={{ padding: '3px 8px', borderRadius: '12px', fontSize: '10px', fontWeight: '700', background: `${bc}22`, color: bc, height: 'fit-content' }}>
                      {emp.burnout_risk}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#9ca3af' }}>
                      <span>Tasks</span><span style={{ color: '#f3f4f6' }}>{emp.task_load}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#9ca3af' }}>
                      <span>Meetings/wk</span><span style={{ color: '#f3f4f6' }}>{emp.meeting_hours_week}h</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#9ca3af' }}>
                      <span>Productivity</span><span style={{ color: scoreColor(emp.productivity_score) }}>{emp.productivity_score}%</span>
                    </div>
                  </div>
                  <div style={{ width: '100%', height: '4px', background: 'rgba(255,255,255,0.05)', borderRadius: '2px', marginTop: '8px', overflow: 'hidden' }}>
                    <div style={{ width: `${emp.utilization_pct}%`, height: '100%', background: bc }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
