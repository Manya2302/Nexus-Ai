import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import {
  Play, CheckCircle2, XCircle, Clock, RefreshCw,
  ChevronDown, ChevronUp, Zap, GitBranch, ArrowRight
} from 'lucide-react';

interface WorkflowExecution {
  id: number;
  workflow_name: string;
  trigger_command: string | null;
  status: string;
  total_agents: number;
  completed_agents: number;
  failed_agents: number;
  steps: WorkflowStep[];
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

interface WorkflowStep {
  agent: string;
  action: string;
  platform: string;
  status: string;
  result: any;
  error: string | null;
  started_at: string | null;
  completed_at: string | null;
  duration_ms: number;
  is_simulation: boolean;
}

interface Template {
  id: string;
  name: string;
  description: string;
  steps: { agent_name: string; action: string; platform: string }[];
}

const WORKFLOW_TEMPLATES: Template[] = [
  {
    id: 'schedule_and_notify',
    name: 'Schedule Meeting & Notify Team',
    description: 'Creates a calendar event, generates a meeting link, then emails all attendees.',
    steps: [
      { agent_name: 'Calendar Agent', action: 'create_event', platform: 'Google Calendar' },
      { agent_name: 'Meeting Agent', action: 'create_meeting', platform: 'Google Meet' },
      { agent_name: 'Email Agent', action: 'send_email', platform: 'Gmail' },
    ],
  },
  {
    id: 'report_and_notify',
    name: 'Generate Report & Email Leadership',
    description: 'Pulls KPI data, generates a status report, and emails leadership.',
    steps: [
      { agent_name: 'Analytics Agent', action: 'generate_report', platform: 'Internal' },
      { agent_name: 'Email Agent', action: 'send_email', platform: 'Gmail' },
    ],
  },
  {
    id: 'risk_brief',
    name: 'Risk Analysis & Slack Notification',
    description: 'Runs risk analysis and posts a summary to Slack.',
    steps: [
      { agent_name: 'Decision Intelligence Agent', action: 'risk_analysis', platform: 'Internal' },
      { agent_name: 'Communication Agent', action: 'post_message', platform: 'Slack' },
    ],
  },
];

const agentColor = (name: string) => {
  if (name.includes('Calendar')) return '#06b6d4';
  if (name.includes('Meeting')) return '#6366f1';
  if (name.includes('Email')) return '#f43f5e';
  if (name.includes('Analytics')) return '#10b981';
  if (name.includes('Decision')) return '#f59e0b';
  if (name.includes('Communication')) return '#a78bfa';
  return '#9ca3af';
};

const statusStyle = (s: string) => {
  const map: Record<string, { color: string; bg: string }> = {
    completed: { color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
    running: { color: '#06b6d4', bg: 'rgba(6,182,212,0.1)' },
    pending: { color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
    failed: { color: '#f43f5e', bg: 'rgba(244,63,94,0.1)' },
    partial: { color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
    success: { color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
  };
  return map[s] || { color: '#6b7280', bg: 'rgba(107,114,128,0.1)' };
};

export const WorkflowEngine: React.FC = () => {
  const [workflows, setWorkflows] = useState<WorkflowExecution[]>([]);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [launching, setLaunching] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [customCommand, setCustomCommand] = useState('');

  useEffect(() => {
    load();
    const interval = setInterval(load, 3000);
    return () => clearInterval(interval);
  }, []);

  const load = async () => {
    try {
      const data = await api.getWorkflows();
      setWorkflows(data);
    } catch (e) {}
    finally { setLoading(false); }
  };

  const launchTemplate = async (tmpl: Template, trigger?: string) => {
    setLaunching(tmpl.id);
    try {
      const wf = await api.createWorkflow({
        workflow_name: tmpl.name,
        trigger_command: trigger || tmpl.description,
        steps: tmpl.steps.map(s => ({ ...s, params: {} })),
      });
      await load();
      setExpanded(wf.id);
    } catch (e: any) { alert(e.message); }
    finally { setLaunching(null); }
  };

  const launchCustom = async () => {
    if (!customCommand.trim()) return;
    const tmpl = WORKFLOW_TEMPLATES[0];
    await launchTemplate({ ...tmpl, name: `Custom: ${customCommand.slice(0, 40)}` }, customCommand);
    setCustomCommand('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div>
        <h2 style={{ fontSize: '24px', fontWeight: '700', color: '#f3f4f6' }}>Workflow Execution Engine</h2>
        <p style={{ fontSize: '14px', color: '#9ca3af', marginTop: '4px' }}>
          Orchestrate multi-agent workflows. Every step is tracked and logged.
        </p>
      </div>

      {/* Custom Command Launch */}
      <div style={{ background: 'rgba(6,182,212,0.05)', border: '1px solid rgba(6,182,212,0.2)', borderRadius: '16px', padding: '20px' }}>
        <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#06b6d4', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Zap size={16} /> Natural Language Workflow Trigger
        </h3>
        <div style={{ display: 'flex', gap: '12px' }}>
          <input
            value={customCommand}
            onChange={e => setCustomCommand(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && launchCustom()}
            placeholder="e.g. Schedule a leadership meeting and email all attendees..."
            className="glass-input"
            style={{ flex: 1, fontSize: '14px' }}
          />
          <button onClick={launchCustom} disabled={!customCommand.trim() || !!launching} className="btn-primary" style={{ padding: '12px 20px', display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap' }}>
            {launching ? <RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Play size={14} />}
            Launch
          </button>
        </div>
      </div>

      {/* Templates */}
      <div>
        <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#f3f4f6', marginBottom: '12px' }}>
          Pre-built Templates
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
          {WORKFLOW_TEMPLATES.map(tmpl => (
            <div key={tmpl.id} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <h4 style={{ fontSize: '14px', fontWeight: '700', color: '#f3f4f6' }}>{tmpl.name}</h4>
                <p style={{ fontSize: '12px', color: '#9ca3af', marginTop: '4px', lineHeight: '1.5' }}>{tmpl.description}</p>
              </div>
              {/* Step chain visualization */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                {tmpl.steps.map((s, i) => (
                  <React.Fragment key={i}>
                    <span style={{ fontSize: '10px', fontWeight: '600', color: agentColor(s.agent_name), background: `${agentColor(s.agent_name)}15`, padding: '3px 8px', borderRadius: '6px' }}>
                      {s.agent_name.replace(' Agent', '')}
                    </span>
                    {i < tmpl.steps.length - 1 && <ArrowRight size={10} color="#4b5563" />}
                  </React.Fragment>
                ))}
              </div>
              <button
                onClick={() => launchTemplate(tmpl)}
                disabled={launching === tmpl.id}
                className="btn-primary"
                style={{ fontSize: '12px', padding: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: 'auto' }}
              >
                {launching === tmpl.id ? <RefreshCw size={12} style={{ animation: 'spin 1s linear infinite' }} /> : <Play size={12} />}
                {launching === tmpl.id ? 'Launching...' : 'Run Workflow'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Execution History */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#f3f4f6' }}>
            Execution History
          </h3>
          <button onClick={load} style={{ background: 'none', border: 'none', color: '#6b7280', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}>
            <RefreshCw size={12} /> Refresh
          </button>
        </div>

        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#6b7280' }}>
            <RefreshCw size={20} style={{ animation: 'spin 1s linear infinite' }} />
          </div>
        ) : workflows.length === 0 ? (
          <div style={{ padding: '60px', textAlign: 'center', color: '#6b7280', background: 'rgba(255,255,255,0.02)', border: '1px dashed var(--border-color)', borderRadius: '12px' }}>
            <GitBranch size={36} style={{ marginBottom: '12px', opacity: 0.3 }} />
            <p>No workflows executed yet. Launch a template above.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {workflows.map(wf => {
              const ss = statusStyle(wf.status);
              const isOpen = expanded === wf.id;
              const progress = wf.total_agents > 0 ? (wf.completed_agents / wf.total_agents) * 100 : 0;
              return (
                <div key={wf.id} style={{ background: 'rgba(255,255,255,0.02)', border: `1px solid ${wf.status === 'running' ? 'rgba(6,182,212,0.3)' : 'var(--border-color)'}`, borderRadius: '14px', overflow: 'hidden' }}>
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '16px 20px', cursor: 'pointer' }}
                    onClick={() => setExpanded(isOpen ? null : wf.id)}
                  >
                    {/* Status icon */}
                    <div style={{ flexShrink: 0 }}>
                      {wf.status === 'completed' ? <CheckCircle2 size={20} color="#10b981" /> :
                        wf.status === 'failed' ? <XCircle size={20} color="#f43f5e" /> :
                          wf.status === 'running' ? <RefreshCw size={20} color="#06b6d4" style={{ animation: 'spin 1s linear infinite' }} /> :
                            <Clock size={20} color="#f59e0b" />}
                    </div>

                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <h4 style={{ fontSize: '14px', fontWeight: '700', color: '#f3f4f6' }}>{wf.workflow_name}</h4>
                        <span style={{ fontSize: '10px', fontWeight: '700', color: ss.color, background: ss.bg, padding: '2px 8px', borderRadius: '6px', textTransform: 'capitalize' }}>{wf.status}</span>
                      </div>
                      {wf.trigger_command && (
                        <p style={{ fontSize: '12px', color: '#9ca3af', marginTop: '2px' }}>"{wf.trigger_command}"</p>
                      )}
                      {/* Progress bar */}
                      <div style={{ width: '200px', height: '4px', background: 'rgba(255,255,255,0.05)', borderRadius: '2px', marginTop: '8px', overflow: 'hidden' }}>
                        <div style={{ width: `${progress}%`, height: '100%', background: wf.status === 'failed' ? '#f43f5e' : '#10b981', transition: 'width 0.5s' }} />
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '16px', alignItems: 'center', fontSize: '12px', color: '#6b7280' }}>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontWeight: '700', color: '#10b981', fontSize: '16px' }}>{wf.completed_agents}</div>
                        <div style={{ fontSize: '10px' }}>Done</div>
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontWeight: '700', color: '#f43f5e', fontSize: '16px' }}>{wf.failed_agents}</div>
                        <div style={{ fontSize: '10px' }}>Failed</div>
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontWeight: '700', color: '#9ca3af', fontSize: '16px' }}>{wf.total_agents}</div>
                        <div style={{ fontSize: '10px' }}>Total</div>
                      </div>
                      {isOpen ? <ChevronUp size={16} color="#6b7280" /> : <ChevronDown size={16} color="#6b7280" />}
                    </div>
                  </div>

                  {/* Expanded Steps */}
                  {isOpen && wf.steps && wf.steps.length > 0 && (
                    <div style={{ borderTop: '1px solid var(--border-color)', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <h5 style={{ fontSize: '11px', fontWeight: '700', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Execution Steps</h5>
                      {wf.steps.map((step, i) => {
                        const ss2 = statusStyle(step.status);
                        return (
                          <div key={i} style={{ display: 'flex', gap: '12px', background: 'rgba(255,255,255,0.02)', padding: '12px 16px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                            <div style={{ flexShrink: 0, paddingTop: '2px' }}>
                              {step.status === 'success' ? <CheckCircle2 size={16} color="#10b981" /> :
                                step.status === 'failed' ? <XCircle size={16} color="#f43f5e" /> :
                                  <Clock size={16} color="#f59e0b" />}
                            </div>
                            <div style={{ flex: 1 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '13px', fontWeight: '700', color: agentColor(step.agent) }}>{step.agent}</span>
                                <span style={{ fontSize: '10px', color: '#9ca3af', fontFamily: 'monospace' }}>{step.action}</span>
                                <span style={{ fontSize: '10px', color: '#6b7280' }}>→ {step.platform}</span>
                                <span style={{ marginLeft: 'auto', fontSize: '10px', fontWeight: '700', color: ss2.color, background: ss2.bg, padding: '2px 6px', borderRadius: '4px' }}>{step.status}</span>
                                {step.is_simulation && <span style={{ fontSize: '10px', color: '#f59e0b', background: 'rgba(245,158,11,0.1)', padding: '2px 6px', borderRadius: '4px' }}>Simulated</span>}
                              </div>
                              {step.result?.message && (
                                <p style={{ fontSize: '12px', color: '#9ca3af', marginTop: '6px' }}>{step.result.message}</p>
                              )}
                              {step.result?.meet_link && (
                                <a href={step.result.meet_link} target="_blank" rel="noopener noreferrer" style={{ fontSize: '12px', color: '#06b6d4' }}>
                                  🔗 {step.result.meet_link}
                                </a>
                              )}
                              {step.error && <p style={{ fontSize: '12px', color: '#f43f5e', marginTop: '4px' }}>Error: {step.error}</p>}
                              {step.duration_ms > 0 && <p style={{ fontSize: '11px', color: '#4b5563', marginTop: '2px' }}>⏱ {step.duration_ms}ms</p>}
                            </div>
                          </div>
                        );
                      })}
                      {wf.completed_at && (
                        <p style={{ fontSize: '11px', color: '#4b5563', textAlign: 'right' }}>
                          Completed: {new Date(wf.completed_at).toLocaleString()}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
