import React, { useState, useEffect } from 'react';
import { ShieldCheck, RefreshCw, AlertTriangle, CheckCircle, XCircle, Eye } from 'lucide-react';

const API = 'http://127.0.0.1:8000/api/v1';
const authHeader = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('nexus_token')}` });

const sevColor = (s: string) => s === 'Critical' ? '#f43f5e' : s === 'High' ? '#f97316' : s === 'Medium' ? '#f59e0b' : '#10b981';
const scoreColor = (s: number) => s >= 85 ? '#10b981' : s >= 70 ? '#f59e0b' : '#f43f5e';

const COMPONENT_LABELS: Record<string, string> = {
  policy_compliance: 'Policy Compliance',
  security_posture: 'Security Posture',
  operational_health: 'Operational Health',
  audit_readiness: 'Audit Readiness',
  risk_response: 'Risk Response',
  process_adherence: 'Process Adherence',
};

export const GovernanceCenter: React.FC = () => {
  const [scan, setScan] = useState<any>(null);
  const [violations, setViolations] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [resolvingId, setResolvingId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'violations' | 'policies'>('overview');

  const loadViolations = async () => {
    const r = await fetch(`${API}/phase5/governance/violations`, { headers: authHeader() });
    if (r.ok) setViolations(await r.json());
  };

  const runScan = async () => {
    setLoading(true);
    const r = await fetch(`${API}/phase5/governance/scan`, { method: 'POST', headers: authHeader() });
    if (r.ok) { setScan(await r.json()); await loadViolations(); }
    setLoading(false);
  };

  const resolveViolation = async (id: number) => {
    setResolvingId(id);
    await fetch(`${API}/phase5/governance/violations/${id}/resolve`, {
      method: 'POST', headers: authHeader(),
      body: JSON.stringify({ resolution: 'Resolved by administrator via Governance Center.' })
    });
    await loadViolations();
    setResolvingId(null);
  };

  useEffect(() => { runScan(); }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <ShieldCheck size={28} color="#10b981" />
          <div>
            <h2 style={{ fontSize: '22px', fontWeight: '800', margin: 0 }}>Autonomous Governance Center</h2>
            <p style={{ fontSize: '13px', color: '#9ca3af', margin: 0 }}>Continuous compliance monitoring, policy enforcement, and audit readiness</p>
          </div>
        </div>
        <button onClick={runScan} disabled={loading} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          {loading ? 'Scanning...' : 'Run Governance Scan'}
        </button>
      </div>

      {scan && (
        <>
          {/* Governance Score */}
          <div style={{ background: `linear-gradient(135deg, ${scoreColor(scan.governance_score)}18 0%, rgba(6,182,212,0.08) 100%)`, border: `1px solid ${scoreColor(scan.governance_score)}44`, borderRadius: '16px', padding: '28px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '20px' }}>
            <div>
              <div style={{ fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#6b7280', marginBottom: '8px' }}>Governance Health Score</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                <span style={{ fontSize: '64px', fontWeight: '900', color: scoreColor(scan.governance_score), lineHeight: '1' }}>{scan.governance_score}</span>
                <span style={{ fontSize: '24px', color: '#6b7280' }}>/100</span>
              </div>
              <span style={{ padding: '6px 16px', borderRadius: '20px', fontSize: '13px', fontWeight: '700', background: `${scoreColor(scan.governance_score)}22`, color: scoreColor(scan.governance_score), border: `1px solid ${scoreColor(scan.governance_score)}44`, display: 'inline-block', marginTop: '8px' }}>
                {scan.status}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
              {[
                { label: 'Total Violations', val: scan.total_violations, col: '#f59e0b' },
                { label: 'Critical', val: scan.critical_violations, col: '#f43f5e' },
                { label: 'High', val: scan.high_violations, col: '#f97316' },
              ].map((k, i) => (
                <div key={i} style={{ textAlign: 'center', padding: '12px', background: `${k.col}11`, border: `1px solid ${k.col}33`, borderRadius: '10px', minWidth: '80px' }}>
                  <div style={{ fontSize: '22px', fontWeight: '800', color: k.col }}>{k.val}</div>
                  <div style={{ fontSize: '10px', color: '#9ca3af', textTransform: 'uppercase', marginTop: '2px' }}>{k.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Component Scores */}
          <div className="glass-panel" style={{ padding: '20px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: '700', marginBottom: '14px' }}>Component Governance Scores</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '10px' }}>
              {scan.component_scores && Object.entries(scan.component_scores).map(([key, val]: [string, any]) => (
                <div key={key} style={{ padding: '12px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <span style={{ fontSize: '12px', color: '#9ca3af' }}>{COMPONENT_LABELS[key] || key}</span>
                    <span style={{ fontSize: '14px', fontWeight: '700', color: scoreColor(val) }}>{val}%</span>
                  </div>
                  <div style={{ width: '100%', height: '5px', background: 'rgba(255,255,255,0.05)', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ width: `${val}%`, height: '100%', background: scoreColor(val), transition: 'width 0.6s ease' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Violations */}
      {violations.length > 0 && (
        <div className="glass-panel" style={{ padding: '24px' }}>
          <h3 style={{ fontSize: '15px', fontWeight: '700', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={16} color="#f59e0b" /> Policy Violations ({violations.length})
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '420px', overflowY: 'auto' }}>
            {violations.map(v => {
              const col = sevColor(v.severity);
              return (
                <div key={v.id} style={{ padding: '16px', borderRadius: '10px', background: `${col}08`, border: `1px solid ${col}33` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                    <div>
                      <span style={{ fontSize: '11px', color: '#6b7280', fontFamily: 'monospace' }}>{v.policy_id}</span>
                      <h4 style={{ fontSize: '14px', fontWeight: '700', color: col, margin: '2px 0' }}>{v.policy_name}</h4>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <span style={{ padding: '3px 10px', borderRadius: '12px', fontSize: '10px', fontWeight: '700', background: `${col}22`, color: col, border: `1px solid ${col}44` }}>{v.severity}</span>
                      <span style={{ padding: '3px 10px', borderRadius: '12px', fontSize: '10px', fontWeight: '700', background: v.status === 'Resolved' ? 'rgba(16,185,129,0.15)' : 'rgba(245,158,11,0.1)', color: v.status === 'Resolved' ? '#10b981' : '#f59e0b' }}>{v.status}</span>
                    </div>
                  </div>
                  <p style={{ fontSize: '13px', color: '#d1d5db', marginBottom: '8px' }}>{v.description}</p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <p style={{ fontSize: '12px', color: '#10b981', margin: 0 }}>→ {v.recommended_action}</p>
                    {v.status !== 'Resolved' && (
                      <button onClick={() => resolveViolation(v.id)} disabled={resolvingId === v.id}
                        style={{ background: '#10b981', border: 'none', color: '#fff', padding: '6px 14px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <CheckCircle size={12} /> Resolve
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Policies Checked */}
      {scan?.policies_checked && (
        <div className="glass-panel" style={{ padding: '20px' }}>
          <h3 style={{ fontSize: '15px', fontWeight: '700', marginBottom: '14px' }}>Policies Monitored</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '10px' }}>
            {scan.policies_checked.map((p: any) => (
              <div key={p.id} style={{ padding: '14px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontSize: '11px', color: '#6b7280', fontFamily: 'monospace' }}>{p.id}</span>
                  <span style={{ fontSize: '10px', padding: '2px 8px', borderRadius: '10px', background: `${sevColor(p.severity)}22`, color: sevColor(p.severity) }}>{p.severity}</span>
                </div>
                <div style={{ fontSize: '13px', fontWeight: '700', color: '#f3f4f6', marginBottom: '4px' }}>{p.name}</div>
                <div style={{ fontSize: '12px', color: '#9ca3af' }}>{p.description}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
