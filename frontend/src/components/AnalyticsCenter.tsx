import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { BarChart3, TrendingUp, Clock, UserCheck } from 'lucide-react';

type AnalyticsSubTab = 'executive' | 'operational' | 'team' | 'project' | 'agent';

export const AnalyticsCenter: React.FC = () => {
  const [subTab, setSubTab] = useState<AnalyticsSubTab>('executive');
  const [analyticsData, setAnalyticsData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAnalytics();
  }, []);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const data = await api.getDashboardAnalytics();
      setAnalyticsData(data);
    } catch (e) {
      console.error("Failed to load analytics data", e);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !analyticsData) {
    return (
      <div style={{ padding: '60px', textAlign: 'center', color: '#9ca3af' }}>
        <Clock size={32} className="animate-spin" style={{ margin: '0 auto 12px' }} />
        Analyzing enterprise statistics...
      </div>
    );
  }

  const { summary, agent_overview, team_overview, project_overview, operational_trends } = analyticsData;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
      
      {/* Title */}
      <div>
        <h2 style={{ fontSize: '24px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <BarChart3 size={28} color="#06b6d4" />
          Enterprise Analytics Center
        </h2>
        <p style={{ fontSize: '14px', color: '#9ca3af', marginTop: '4px' }}>
          Real-time organizational performance metrics, velocity metrics, and agent utilization trends.
        </p>
      </div>

      {/* Sub tabs navigation */}
      <div style={{ display: 'flex', gap: '6px', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
        {(['executive', 'operational', 'team', 'project', 'agent'] as AnalyticsSubTab[]).map(tab => (
          <button 
            key={tab}
            onClick={() => setSubTab(tab)}
            style={{
              background: subTab === tab ? 'rgba(255,255,255,0.05)' : 'none',
              border: 'none',
              color: subTab === tab ? '#06b6d4' : '#9ca3af',
              padding: '8px 16px',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: subTab === tab ? '700' : '500',
              textTransform: 'capitalize',
              fontSize: '13px'
            }}
          >
            {tab} Overview
          </button>
        ))}
      </div>

      {/* RENDER SUBTAB: EXECUTIVE OVERVIEW */}
      {subTab === 'executive' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }} className="animate-slide-up">
          {/* Summary Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px' }}>
            <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '11px', fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase' }}>Tasks Completion Rate</span>
              <span style={{ fontSize: '24px', fontWeight: '800', color: '#10b981' }}>{summary.completion_rate}%</span>
              <span style={{ fontSize: '11px', color: '#6b7280' }}>{summary.tasks_completed} of {summary.total_tasks} completed</span>
            </div>
            <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '11px', fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase' }}>Meeting Hours Volume</span>
              <span style={{ fontSize: '24px', fontWeight: '800', color: '#3b82f6' }}>{summary.meeting_hours}h</span>
              <span style={{ fontSize: '11px', color: '#6b7280' }}>Cumulative meeting durations</span>
            </div>
            <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '11px', fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase' }}>Decision Latency</span>
              <span style={{ fontSize: '24px', fontWeight: '800', color: '#818cf8' }}>{summary.decision_latency_hr} hrs</span>
              <span style={{ fontSize: '11px', color: '#6b7280' }}>Mean time to resolve strategic items</span>
            </div>
            <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '11px', fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase' }}>Workflow Success</span>
              <span style={{ fontSize: '24px', fontWeight: '800', color: '#f59e0b' }}>{summary.workflow_success_rate}%</span>
              <span style={{ fontSize: '11px', color: '#6b7280' }}>Successful automation executions</span>
            </div>
          </div>

          {/* Operational Trends Visual Chart */}
          <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '700' }}>Daily Operational Velocity</h3>
              <span style={{ fontSize: '12px', color: '#9ca3af', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <TrendingUp size={14} color="#10b981" /> Completed Tasks vs Hours
              </span>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: '180px', padding: '0 20px', borderBottom: '1px solid var(--border-color)' }}>
              {operational_trends.task_completion_trend.map((val: number, i: number) => {
                const heightPct = (val / 35) * 100;
                return (
                  <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', flex: 1 }}>
                    <div style={{ display: 'flex', gap: '4px', alignItems: 'flex-end', height: '140px', justifyContent: 'center' }}>
                      {/* Task bar */}
                      <div 
                        style={{ 
                          width: '16px', 
                          height: `${heightPct}%`, 
                          backgroundColor: '#06b6d4', 
                          borderRadius: '4px 4px 0 0',
                          transition: 'height 0.5s ease',
                          position: 'relative'
                        }}
                        title={`Tasks: ${val}`}
                      />
                      {/* Meeting bar */}
                      <div 
                        style={{ 
                          width: '16px', 
                          height: `${(operational_trends.meeting_hours_trend[i] / 18) * 100}%`, 
                          backgroundColor: '#818cf8', 
                          borderRadius: '4px 4px 0 0',
                          transition: 'height 0.5s ease'
                        }}
                        title={`Meeting hours: ${operational_trends.meeting_hours_trend[i]}`}
                      />
                    </div>
                    <span style={{ fontSize: '11px', color: '#6b7280' }}>{operational_trends.days[i]}</span>
                  </div>
                );
              })}
            </div>
            <div style={{ display: 'flex', gap: '16px', fontSize: '12px', justifyContent: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ width: '12px', height: '12px', backgroundColor: '#06b6d4', borderRadius: '3px' }}></div>
                <span style={{ color: '#9ca3af' }}>Completed Tasks Count</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ width: '12px', height: '12px', backgroundColor: '#818cf8', borderRadius: '3px' }}></div>
                <span style={{ color: '#9ca3af' }}>Meeting Hours Spent</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RENDER SUBTAB: OPERATIONAL */}
      {subTab === 'operational' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px' }} className="animate-slide-up">
          <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '700', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
              Execution Performance
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: '#9ca3af' }}>
                  <span>API Handoff Response Time</span>
                  <strong style={{ color: '#f3f4f6' }}>{summary.response_time_sec}s</strong>
                </div>
                <div style={{ width: '100%', height: '4px', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: '2px', marginTop: '6px' }}>
                  <div style={{ width: '15%', height: '100%', backgroundColor: '#10b981' }}></div>
                </div>
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: '#9ca3af' }}>
                  <span>Project Milestone Velocity</span>
                  <strong style={{ color: '#f3f4f6' }}>{summary.project_velocity_pct}%</strong>
                </div>
                <div style={{ width: '100%', height: '4px', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: '2px', marginTop: '6px' }}>
                  <div style={{ width: `${summary.project_velocity_pct}%`, height: '100%', backgroundColor: '#06b6d4' }}></div>
                </div>
              </div>
            </div>
          </div>

          <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '700', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
              Operational Health Metrics
            </h3>
            <p style={{ fontSize: '13px', color: '#9ca3af', lineHeight: '1.5' }}>
              AI core pipelines show zero memory leaks. Chromadb vector buffers are syncing every 60s. Fallbacks for vector indexes are currently set to local TF-IDF text similarity algorithms.
            </p>
          </div>
        </div>
      )}

      {/* RENDER SUBTAB: TEAM */}
      {subTab === 'team' && (
        <div className="glass-panel animate-slide-up" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '700', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
            Team Load & Velocity Matrix
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {team_overview.map((team: any, i: number) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.01)', padding: '16px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                <div>
                  <h4 style={{ fontSize: '14px', fontWeight: '700', color: '#f3f4f6' }}>{team.team_name}</h4>
                  <div style={{ display: 'flex', gap: '10px', marginTop: '4px', fontSize: '12px', color: '#9ca3af' }}>
                    <span>Tasks Completed: <strong>{team.tasks_completed}</strong></span>
                    <span>•</span>
                    <span>Burnout Risk: <strong style={{ color: team.burnout_risk === 'High' ? '#f43f5e' : team.burnout_risk === 'Medium' ? '#f59e0b' : '#10b981' }}>{team.burnout_risk}</strong></span>
                  </div>
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontSize: '13px', color: '#9ca3af' }}>Velocity:</span>
                  <span style={{ fontSize: '16px', fontWeight: '800', color: '#06b6d4' }}>{team.velocity}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* RENDER SUBTAB: PROJECT */}
      {subTab === 'project' && (
        <div className="glass-panel animate-slide-up" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '700', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
            Milestones and Delivery Risk Tracker
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px' }}>
            {project_overview.map((proj: any, i: number) => (
              <div key={i} className="glass-panel" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className={`badge ${proj.status === 'At Risk' ? 'badge-rose' : 'badge-emerald'}`} style={{ fontSize: '9px' }}>
                    {proj.status}
                  </span>
                  <span style={{ fontSize: '11px', color: '#6b7280' }}>{proj.team}</span>
                </div>
                <h4 style={{ fontSize: '15px', fontWeight: '700', color: '#f3f4f6' }}>{proj.project_name}</h4>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#9ca3af' }}>
                    <span>Velocity:</span>
                    <span>{proj.velocity}%</span>
                  </div>
                  <div style={{ width: '100%', height: '4px', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: '2px' }}>
                    <div style={{ width: `${proj.velocity}%`, height: '100%', backgroundColor: proj.status === 'At Risk' ? '#f43f5e' : '#06b6d4' }}></div>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: '#6b7280', borderTop: '1px solid rgba(255,255,255,0.03)', paddingTop: '8px', marginTop: '4px' }}>
                  <span>Risk Score: <strong style={{ color: proj.risk_score > 50 ? '#f43f5e' : '#10b981' }}>{proj.risk_score}/100</strong></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* RENDER SUBTAB: AGENT */}
      {subTab === 'agent' && (
        <div className="glass-panel animate-slide-up" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '700', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
            Agent Utilization & Success Rate Reports
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {agent_overview.map((agent: any, i: number) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.01)', padding: '16px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <UserCheck size={18} color="#818cf8" />
                  <div>
                    <h4 style={{ fontSize: '14px', fontWeight: '700', color: '#f3f4f6' }}>{agent.agent_name}</h4>
                    <span style={{ fontSize: '12px', color: '#9ca3af' }}>Executions: <strong>{agent.executions} runs</strong> ({agent.percentage}%)</span>
                  </div>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                  <span style={{ fontSize: '11px', color: '#6b7280' }}>Success Rate:</span>
                  <span style={{ fontSize: '15px', fontWeight: '800', color: agent.success_rate >= 95 ? '#10b981' : '#f59e0b' }}>
                    {agent.success_rate}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
