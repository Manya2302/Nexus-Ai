import React, { useState, useEffect } from 'react';
import { Users, RefreshCw, TrendingUp, AlertTriangle, CheckCircle, Clock } from 'lucide-react';

const API = 'http://127.0.0.1:8000/api/v1';
const authHeader = () => ({ Authorization: `Bearer ${localStorage.getItem('nexus_token')}` });

const StatusColor = { Overloaded: '#f43f5e', Optimal: '#10b981', Underutilized: '#f59e0b' };
const PriorityColor = { Critical: '#f43f5e', High: '#f97316', Medium: '#f59e0b', Low: '#10b981' };

export const ResourceCenter: React.FC = () => {
  const [analysis, setAnalysis] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/intelligence/resources/analyze`, { headers: authHeader() });
      if (r.ok) setAnalysis(await r.json());
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  if (!analysis && loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: '60px', color: '#9ca3af' }}>
      <RefreshCw size={24} className="animate-spin" style={{ marginRight: 10 }} /> Analyzing resource allocation...
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Users size={28} color="#06b6d4" />
          <div>
            <h2 style={{ fontSize: '22px', fontWeight: '800', margin: 0 }}>Resource Optimization Center</h2>
            <p style={{ fontSize: '13px', color: '#9ca3af', margin: 0 }}>Workforce allocation analysis and hiring recommendations</p>
          </div>
        </div>
        <button onClick={load} disabled={loading} className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {analysis && (
        <>
          {/* Summary KPIs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '14px' }}>
            {[
              { label: 'Active Tasks', value: analysis.total_active_tasks, color: '#06b6d4' },
              { label: 'Projects', value: analysis.total_projects, color: '#8b5cf6' },
              { label: 'At-Risk Projects', value: analysis.at_risk_projects, color: '#f43f5e' },
              { label: 'Utilization', value: `${analysis.overall_utilization_pct}%`, color: '#f59e0b' },
              { label: 'Productivity Gain', value: `+${analysis.expected_productivity_gain}%`, color: '#10b981' },
            ].map((k, i) => (
              <div key={i} style={{ background: `${k.color}11`, border: `1px solid ${k.color}33`, padding: '16px', borderRadius: '10px' }}>
                <div style={{ fontSize: '11px', color: '#9ca3af', fontWeight: '600', textTransform: 'uppercase', marginBottom: '6px' }}>{k.label}</div>
                <div style={{ fontSize: '24px', fontWeight: '800', color: k.color }}>{k.value}</div>
              </div>
            ))}
          </div>

          {/* Team Utilization Grid */}
          <div className="glass-panel" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '700', marginBottom: '16px' }}>Team Utilization Analysis</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {analysis.team_utilization.map((t: any, i: number) => {
                const color = StatusColor[t.status as keyof typeof StatusColor] || '#6b7280';
                return (
                  <div key={i} style={{ background: 'rgba(255,255,255,0.02)', padding: '16px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                      <div>
                        <span style={{ fontSize: '14px', fontWeight: '700', color: '#f3f4f6' }}>{t.team}</span>
                        <span style={{ marginLeft: '10px', fontSize: '11px', color: '#9ca3af' }}>{t.headcount} engineers • {t.active_tasks} active tasks</span>
                      </div>
                      <span style={{ padding: '4px 12px', borderRadius: '20px', fontSize: '11px', fontWeight: '700', background: `${color}22`, color, border: `1px solid ${color}44` }}>
                        {t.status}
                      </span>
                    </div>
                    <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden' }}>
                      <div style={{ width: `${t.utilization}%`, height: '100%', background: color, borderRadius: '4px', transition: 'width 0.6s ease' }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#6b7280', marginTop: '4px' }}>
                      <span>Utilization: {t.utilization}%</span>
                      <span>Capacity: {t.capacity} tasks</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recommendations */}
          <div className="glass-panel" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '700', marginBottom: '16px' }}>Optimization Recommendations</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {analysis.recommendations.map((rec: any, i: number) => {
                const color = PriorityColor[rec.priority as keyof typeof PriorityColor] || '#9ca3af';
                return (
                  <div key={i} style={{ padding: '16px', borderRadius: '10px', background: `${color}08`, border: `1px solid ${color}33` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                      <h4 style={{ fontSize: '14px', fontWeight: '700', color, margin: 0 }}>{rec.action}</h4>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <span className="badge badge-indigo" style={{ fontSize: '9px' }}>{rec.priority}</span>
                        <span className="badge badge-emerald" style={{ fontSize: '9px' }}>{rec.impact}</span>
                      </div>
                    </div>
                    <p style={{ fontSize: '13px', color: '#d1d5db', marginBottom: '8px' }}>{rec.reason}</p>
                    <div style={{ fontSize: '12px', color: '#9ca3af' }}>Cost: <strong style={{ color: '#f59e0b' }}>{rec.cost}</strong></div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
