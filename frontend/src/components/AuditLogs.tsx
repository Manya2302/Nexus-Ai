import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { FileText, Filter, RefreshCw, Activity, Clock } from 'lucide-react';

interface AuditLog {
  id: number;
  integration_id: number | null;
  task_id: number | null;
  agent_name: string;
  action: string;
  platform: string;
  status: string;
  request_summary: any;
  response_summary: any;
  error_message: string | null;
  execution_time_ms: number | null;
  is_simulation: boolean;
  timestamp: string;
}

interface AgentHealth {
  id: number;
  agent_name: string;
  total_executions: number;
  successful_executions: number;
  failed_executions: number;
  avg_execution_time_ms: number;
  success_rate: number;
  last_execution_at: string | null;
  last_error: string | null;
}

interface AuditStats {
  total_actions: number;
  successful: number;
  failed: number;
  simulated: number;
  real_executions: number;
  success_rate: number;
}

const statusBadge = (s: string, sim: boolean) => {
  if (sim) return { color: '#f59e0b', bg: 'rgba(245,158,11,0.1)', label: 'Simulated' };
  if (s === 'success') return { color: '#10b981', bg: 'rgba(16,185,129,0.1)', label: 'Success' };
  if (s === 'failed') return { color: '#f43f5e', bg: 'rgba(244,63,94,0.1)', label: 'Failed' };
  if (s === 'partial') return { color: '#f59e0b', bg: 'rgba(245,158,11,0.1)', label: 'Partial' };
  return { color: '#6b7280', bg: 'rgba(107,114,128,0.1)', label: s };
};

const agentColor = (name: string) => {
  if (name.includes('Calendar')) return '#06b6d4';
  if (name.includes('Meeting')) return '#6366f1';
  if (name.includes('Email')) return '#f43f5e';
  if (name.includes('Analytics')) return '#10b981';
  if (name.includes('Decision')) return '#f59e0b';
  return '#9ca3af';
};

export const AuditLogs: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [stats, setStats] = useState<AuditStats | null>(null);
  const [health, setHealth] = useState<AgentHealth[]>([]);
  const [filterAgent, setFilterAgent] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterSim, setFilterSim] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState<'logs' | 'health'>('logs');

  useEffect(() => { loadAll(); }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [logsData, statsData, healthData] = await Promise.all([
        api.getAuditLogs({ limit: 100 }),
        api.getAuditStats(),
        api.getAgentHealth(),
      ]);
      setLogs(logsData);
      setStats(statsData);
      setHealth(healthData);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const applyFilter = async () => {
    try {
      const params: any = { limit: 100 };
      if (filterAgent) params.agent_name = filterAgent;
      if (filterStatus) params.status = filterStatus;
      if (filterSim !== '') params.is_simulation = filterSim === 'true';
      const data = await api.getAuditLogs(params);
      setLogs(data);
    } catch (e) {}
  };

  const filteredLogs = logs;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h2 style={{ fontSize: '24px', fontWeight: '700', color: '#f3f4f6' }}>Audit & Compliance</h2>
          <p style={{ fontSize: '14px', color: '#9ca3af', marginTop: '4px' }}>Every agent action is logged with full traceability.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button onClick={() => setActiveView('logs')} className={activeView === 'logs' ? 'btn-primary' : 'btn-secondary'} style={{ fontSize: '13px', padding: '8px 16px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <FileText size={14} /> Audit Logs
          </button>
          <button onClick={() => setActiveView('health')} className={activeView === 'health' ? 'btn-primary' : 'btn-secondary'} style={{ fontSize: '13px', padding: '8px 16px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Activity size={14} /> Agent Health
          </button>
          <button onClick={loadAll} className="btn-secondary" style={{ padding: '8px', display: 'flex', alignItems: 'center' }}>
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Stats Row */}
      {stats && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px' }}>
          {[
            { label: 'Total Actions', val: stats.total_actions, color: '#06b6d4' },
            { label: 'Successful', val: stats.successful, color: '#10b981' },
            { label: 'Failed', val: stats.failed, color: '#f43f5e' },
            { label: 'Real Executions', val: stats.real_executions, color: '#6366f1' },
            { label: 'Success Rate', val: `${stats.success_rate}%`, color: stats.success_rate >= 90 ? '#10b981' : '#f59e0b' },
          ].map(s => (
            <div key={s.label} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '14px' }}>
              <div style={{ fontSize: '22px', fontWeight: '800', color: s.color }}>{s.val}</div>
              <div style={{ fontSize: '11px', color: '#9ca3af', marginTop: '4px' }}>{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {activeView === 'logs' && (
        <>
          {/* Filters */}
          <div style={{ display: 'flex', gap: '12px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '16px', alignItems: 'flex-end' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
              <label style={{ fontSize: '10px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>Agent</label>
              <input value={filterAgent} onChange={e => setFilterAgent(e.target.value)} placeholder="Filter by agent..." className="glass-input" style={{ fontSize: '12px' }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '10px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>Status</label>
              <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="glass-input" style={{ fontSize: '12px' }}>
                <option value="">All</option>
                <option value="success">Success</option>
                <option value="failed">Failed</option>
                <option value="partial">Partial</option>
              </select>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '10px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>Type</label>
              <select value={filterSim} onChange={e => setFilterSim(e.target.value)} className="glass-input" style={{ fontSize: '12px' }}>
                <option value="">All</option>
                <option value="false">Real Only</option>
                <option value="true">Simulated Only</option>
              </select>
            </div>
            <button onClick={applyFilter} className="btn-primary" style={{ fontSize: '12px', padding: '8px 16px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Filter size={12} /> Apply
            </button>
          </div>

          {/* Audit Table */}
          {loading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px', color: '#6b7280' }}>
              <RefreshCw size={20} style={{ animation: 'spin 1s linear infinite', marginRight: '8px' }} /> Loading logs...
            </div>
          ) : filteredLogs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px', color: '#6b7280', fontSize: '14px' }}>
              <FileText size={40} style={{ marginBottom: '12px', opacity: 0.3 }} />
              <p>No audit logs yet. Logs appear when agents execute actions.</p>
            </div>
          ) : (
            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', borderRadius: '12px', overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.02)' }}>
                    {['Timestamp', 'Agent', 'Action', 'Platform', 'Status', 'Time', 'Type'].map(h => (
                      <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontSize: '10px', fontWeight: '700', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map((log, i) => {
                    const badge = statusBadge(log.status, log.is_simulation);
                    return (
                      <tr key={log.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)' }}>
                        <td style={{ padding: '12px 16px', color: '#6b7280', fontFamily: 'monospace' }}>
                          {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          <br />
                          <span style={{ fontSize: '10px' }}>{new Date(log.timestamp).toLocaleDateString()}</span>
                        </td>
                        <td style={{ padding: '12px 16px', fontWeight: '600', color: agentColor(log.agent_name) }}>{log.agent_name}</td>
                        <td style={{ padding: '12px 16px', color: '#d1d5db', fontFamily: 'monospace' }}>{log.action}</td>
                        <td style={{ padding: '12px 16px', color: '#9ca3af' }}>{log.platform}</td>
                        <td style={{ padding: '12px 16px' }}>
                          <span style={{ fontSize: '10px', fontWeight: '700', color: badge.color, background: badge.bg, padding: '3px 8px', borderRadius: '6px' }}>{badge.label}</span>
                        </td>
                        <td style={{ padding: '12px 16px', color: '#9ca3af', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          {log.execution_time_ms != null && (
                            <><Clock size={11} />{log.execution_time_ms}ms</>
                          )}
                        </td>
                        <td style={{ padding: '12px 16px' }}>
                          <span style={{ fontSize: '10px', color: log.is_simulation ? '#f59e0b' : '#10b981', background: log.is_simulation ? 'rgba(245,158,11,0.08)' : 'rgba(16,185,129,0.08)', padding: '2px 6px', borderRadius: '4px' }}>
                            {log.is_simulation ? 'Sim' : 'Real'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {activeView === 'health' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
          {health.length === 0 ? (
            <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '60px', color: '#6b7280', fontSize: '14px' }}>
              <Activity size={40} style={{ marginBottom: '12px', opacity: 0.3 }} />
              <p>No health metrics yet. Metrics appear when agents execute actions.</p>
            </div>
          ) : health.map(agent => {
            const rate = agent.success_rate;
            const rateColor = rate >= 95 ? '#10b981' : rate >= 80 ? '#f59e0b' : '#f43f5e';
            return (
              <div key={agent.id} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', borderRadius: '16px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <h3 style={{ fontSize: '16px', fontWeight: '700', color: agentColor(agent.agent_name) }}>{agent.agent_name}</h3>
                    <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '2px' }}>
                      {agent.total_executions} total executions
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '28px', fontWeight: '800', color: rateColor }}>{rate.toFixed(1)}%</div>
                    <div style={{ fontSize: '11px', color: '#6b7280' }}>Success Rate</div>
                  </div>
                </div>

                {/* Health bar */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ width: `${rate}%`, height: '100%', background: rateColor, borderRadius: '3px', transition: 'width 0.5s' }} />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                  {[
                    { label: 'Success', val: agent.successful_executions, color: '#10b981' },
                    { label: 'Failed', val: agent.failed_executions, color: '#f43f5e' },
                    { label: 'Avg Time', val: `${agent.avg_execution_time_ms?.toFixed(0) || 0}ms`, color: '#06b6d4' },
                  ].map(s => (
                    <div key={s.label} style={{ background: 'rgba(255,255,255,0.02)', padding: '10px', borderRadius: '8px', textAlign: 'center' }}>
                      <div style={{ fontSize: '16px', fontWeight: '700', color: s.color }}>{s.val}</div>
                      <div style={{ fontSize: '10px', color: '#6b7280', marginTop: '2px' }}>{s.label}</div>
                    </div>
                  ))}
                </div>

                {agent.last_execution_at && (
                  <p style={{ fontSize: '11px', color: '#6b7280', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Clock size={11} /> Last run: {new Date(agent.last_execution_at).toLocaleString()}
                  </p>
                )}
                {agent.last_error && (
                  <p style={{ fontSize: '11px', color: '#f43f5e', background: 'rgba(244,63,94,0.05)', padding: '8px', borderRadius: '6px' }}>
                    Last Error: {agent.last_error}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
