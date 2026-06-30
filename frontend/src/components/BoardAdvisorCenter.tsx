import React, { useState, useEffect } from 'react';
import { Crown, TrendingUp, DollarSign, FileText, RefreshCw, Award, ChevronRight, Check, X } from 'lucide-react';

const API = 'http://127.0.0.1:8000/api/v1';
const authHeader = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('nexus_token')}` });

const riskCol = (r: string) => r === 'Critical' ? '#f43f5e' : r === 'High' ? '#f97316' : r === 'Medium' ? '#f59e0b' : '#10b981';
const roiColor = (r: string) => parseFloat(r) >= 2.5 ? '#10b981' : parseFloat(r) >= 1.5 ? '#f59e0b' : '#f43f5e';

const BOARD_TEMPLATES = [
  "Where should we invest next quarter?",
  "Should we acquire a competitor?",
  "How should we manage risk exposure?",
  "Should we expand into new markets?",
  "How do we reduce operational costs?",
];

export const BoardAdvisorCenter: React.FC = () => {
  const [question, setQuestion] = useState('');
  const [recommendation, setRecommendation] = useState<any>(null);
  const [boardReport, setBoardReport] = useState<any>(null);
  const [priorities, setPriorities] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'advisor' | 'report' | 'priorities'>('advisor');

  const loadInitial = async () => {
    const [p, h, r] = await Promise.all([
      fetch(`${API}/phase5/board/investment-priorities`, { headers: authHeader() }).then(r => r.ok ? r.json() : []),
      fetch(`${API}/phase5/board/history`, { headers: authHeader() }).then(r => r.ok ? r.json() : []),
      fetch(`${API}/phase5/board/report/latest`, { headers: authHeader() }).then(r => r.ok ? r.json() : null),
    ]);
    setPriorities(p);
    setHistory(h);
    setBoardReport(r);
  };

  const askBoard = async (q?: string) => {
    const query = q || question;
    if (!query.trim()) return;
    setQuestion(query);
    setLoading(true);
    setRecommendation(null);
    const r = await fetch(`${API}/phase5/board/recommend`, {
      method: 'POST', headers: authHeader(), body: JSON.stringify({ question: query })
    });
    if (r.ok) { const d = await r.json(); setRecommendation(d); await loadInitial(); }
    setLoading(false);
  };

  const generateReport = async () => {
    setReportLoading(true);
    const r = await fetch(`${API}/phase5/board/report`, {
      method: 'POST', headers: authHeader(), body: JSON.stringify({ period: 'quarterly' })
    });
    if (r.ok) setBoardReport(await r.json());
    setReportLoading(false);
    setActiveTab('report');
  };

  useEffect(() => { loadInitial(); }, []);

  const actionColor = (a: string) =>
    a === 'Approve' ? '#10b981' : a === 'Escalate' ? '#f43f5e' : a === 'Review' ? '#f59e0b' : '#06b6d4';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Crown size={28} color="#f59e0b" />
          <div>
            <h2 style={{ fontSize: '22px', fontWeight: '800', margin: 0 }}>Executive AI Board Advisor</h2>
            <p style={{ fontSize: '13px', color: '#9ca3af', margin: 0 }}>Board-level strategic advisory with ROI analysis, investment priorities, and quarterly reports</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button onClick={generateReport} disabled={reportLoading} className="btn-primary" style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <FileText size={14} /> {reportLoading ? 'Generating...' : 'Board Report'}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '4px', background: 'rgba(255,255,255,0.03)', padding: '4px', borderRadius: '10px', width: 'fit-content' }}>
        {[['advisor', '🎯 Board Advisor'], ['priorities', '💰 Investment Priorities'], ['report', '📋 Board Report']].map(([key, label]) => (
          <button key={key} onClick={() => setActiveTab(key as any)} style={{
            padding: '8px 18px', borderRadius: '7px', border: 'none', fontSize: '12px', fontWeight: '600',
            background: activeTab === key ? 'rgba(245,158,11,0.2)' : 'transparent',
            color: activeTab === key ? '#fbbf24' : '#9ca3af', cursor: 'pointer'
          }}>{label}</button>
        ))}
      </div>

      {/* BOARD ADVISOR TAB */}
      {activeTab === 'advisor' && (
        <>
          <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', gap: '10px' }}>
              <input value={question} onChange={e => setQuestion(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && askBoard()}
                placeholder="Ask the board: 'Where should we invest next quarter?'"
                className="glass-input" style={{ flex: 1 }}
              />
              <button onClick={() => askBoard()} disabled={loading} className="btn-primary" style={{ padding: '0 20px', whiteSpace: 'nowrap' }}>
                {loading ? 'Advising...' : <><Crown size={14} style={{ marginRight: 6 }} />Ask Board</>}
              </button>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '11px', color: '#6b7280', fontWeight: '600', alignSelf: 'center' }}>AGENDA:</span>
              {BOARD_TEMPLATES.map((t, i) => (
                <button key={i} onClick={() => askBoard(t)}
                  style={{ background: 'none', border: 'none', color: '#f59e0b', cursor: 'pointer', fontSize: '12px', textDecoration: 'underline dotted' }}>{t}</button>
              ))}
            </div>
          </div>

          {recommendation && (
            <div className="glass-panel animate-slide-up" style={{ padding: '28px', borderLeft: '4px solid #f59e0b' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                <span style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#fbbf24' }}>Board Advisory — {recommendation.question}</span>
                <span style={{ padding: '5px 14px', borderRadius: '20px', fontSize: '12px', fontWeight: '700',
                  background: `${actionColor(recommendation.board_action)}22`, color: actionColor(recommendation.board_action),
                  border: `1px solid ${actionColor(recommendation.board_action)}44` }}>
                  Board Action: {recommendation.board_action}
                </span>
              </div>

              <p style={{ fontSize: '18px', fontWeight: '700', color: '#f3f4f6', lineHeight: '1.4', marginBottom: '20px' }}>{recommendation.headline}</p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', marginBottom: '20px' }}>
                {[
                  { label: 'Confidence', val: `${recommendation.confidence}%`, col: '#8b5cf6' },
                  { label: 'Risk Exposure', val: recommendation.risk_exposure, col: riskCol(recommendation.risk_exposure) },
                ].map((m, i) => (
                  <div key={i} style={{ background: `${m.col}11`, border: `1px solid ${m.col}33`, padding: '14px', borderRadius: '10px' }}>
                    <div style={{ fontSize: '11px', color: '#9ca3af', textTransform: 'uppercase', marginBottom: '4px' }}>{m.label}</div>
                    <div style={{ fontSize: '20px', fontWeight: '800', color: m.col }}>{m.val}</div>
                  </div>
                ))}
              </div>

              <div style={{ marginBottom: '16px' }}>
                <div style={{ fontSize: '12px', color: '#9ca3af', textTransform: 'uppercase', marginBottom: '6px' }}>Expected Impact</div>
                <p style={{ fontSize: '14px', color: '#e5e7eb', lineHeight: '1.6' }}>{recommendation.expected_impact}</p>
              </div>

              {recommendation.investment_priorities?.length > 0 && (
                <div style={{ marginBottom: '16px' }}>
                  <div style={{ fontSize: '12px', color: '#9ca3af', textTransform: 'uppercase', marginBottom: '10px' }}>Investment Priorities</div>
                  {recommendation.investment_priorities.slice(0, 3).map((p: any, i: number) => (
                    <div key={i} style={{ display: 'flex', gap: '12px', marginBottom: '8px', padding: '12px', background: 'rgba(245,158,11,0.05)', borderRadius: '8px', border: '1px solid rgba(245,158,11,0.15)' }}>
                      <span style={{ fontSize: '18px', fontWeight: '900', color: '#f59e0b', minWidth: '28px' }}>#{p.priority}</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '13px', fontWeight: '700', color: '#f3f4f6', marginBottom: '2px' }}>{p.area}</div>
                        <div style={{ display: 'flex', gap: '12px', fontSize: '12px' }}>
                          <span style={{ color: '#10b981' }}>ROI: {p.expected_roi}</span>
                          <span style={{ color: '#8b5cf6' }}>Confidence: {p.confidence}%</span>
                          <span style={{ color: '#06b6d4' }}>{p.budget_range}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {recommendation.alternatives?.length > 0 && (
                <div>
                  <div style={{ fontSize: '12px', color: '#9ca3af', textTransform: 'uppercase', marginBottom: '8px' }}>Alternative Strategies</div>
                  {recommendation.alternatives.map((a: string, i: number) => (
                    <div key={i} style={{ display: 'flex', gap: '8px', padding: '10px 12px', background: 'rgba(255,255,255,0.02)', borderRadius: '6px', marginBottom: '6px' }}>
                      <ChevronRight size={14} color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />
                      <span style={{ fontSize: '13px', color: '#d1d5db' }}>{a}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* History */}
          {history.length > 0 && (
            <div className="glass-panel" style={{ padding: '20px' }}>
              <h3 style={{ fontSize: '15px', fontWeight: '700', marginBottom: '14px' }}>Board Recommendation History</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '300px', overflowY: 'auto' }}>
                {history.map(h => (
                  <div key={h.id} style={{ padding: '12px', background: 'rgba(255,255,255,0.01)', borderRadius: '8px', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: '12px', fontWeight: '700', color: '#e5e7eb', marginBottom: '2px' }}>{h.headline}</div>
                      <div style={{ fontSize: '11px', color: '#9ca3af' }}>{h.question}</div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexShrink: 0, marginLeft: '10px' }}>
                      <span style={{ padding: '3px 8px', borderRadius: '10px', fontSize: '10px', fontWeight: '700',
                        background: `${actionColor(h.board_action)}22`, color: actionColor(h.board_action) }}>
                        {h.board_action}
                      </span>
                      <span style={{ padding: '3px 8px', borderRadius: '10px', fontSize: '10px', background: 'rgba(139,92,246,0.15)', color: '#a78bfa' }}>
                        {h.confidence}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* INVESTMENT PRIORITIES TAB */}
      {activeTab === 'priorities' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {priorities.map((p: any) => (
            <div key={p.priority} style={{ padding: '22px', borderRadius: '12px', background: 'rgba(245,158,11,0.04)', border: '1px solid rgba(245,158,11,0.2)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
                  <div style={{ fontSize: '32px', fontWeight: '900', color: '#f59e0b', minWidth: '40px' }}>#{p.priority}</div>
                  <div>
                    <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#f3f4f6', margin: 0 }}>{p.area}</h3>
                    <span className={`badge badge-${p.risk_level === 'Low' ? 'emerald' : 'amber'}`} style={{ fontSize: '10px', marginTop: '4px', display: 'inline-block' }}>
                      Risk: {p.risk_level}
                    </span>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '28px', fontWeight: '900', color: roiColor(p.expected_roi) }}>{p.expected_roi}</div>
                  <div style={{ fontSize: '11px', color: '#9ca3af' }}>Expected ROI</div>
                </div>
              </div>
              <p style={{ fontSize: '13px', color: '#9ca3af', marginBottom: '14px' }}>{p.rationale}</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px', fontSize: '12px' }}>
                {[
                  { label: 'Confidence', val: `${p.confidence}%`, col: '#8b5cf6' },
                  { label: 'Budget', val: p.budget_range, col: '#06b6d4' },
                  { label: 'Timeframe', val: p.timeframe, col: '#10b981' },
                ].map((k, i) => (
                  <div key={i} style={{ padding: '10px', background: `${k.col}11`, borderRadius: '6px', border: `1px solid ${k.col}22` }}>
                    <div style={{ color: '#9ca3af', marginBottom: '2px' }}>{k.label}</div>
                    <div style={{ fontWeight: '700', color: k.col }}>{k.val}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* BOARD REPORT TAB */}
      {activeTab === 'report' && boardReport && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ background: 'rgba(245,158,11,0.05)', border: '1px solid rgba(245,158,11,0.2)', padding: '20px', borderRadius: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#fbbf24', margin: 0 }}>📋 {boardReport.period.charAt(0).toUpperCase() + boardReport.period.slice(1)} Board Report</h3>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px' }}>
                <span style={{ fontSize: '28px', fontWeight: '900', color: '#10b981' }}>{boardReport.health_score}</span>
                <span style={{ color: '#6b7280', fontSize: '14px' }}>/100</span>
              </div>
            </div>
            <p style={{ fontSize: '14px', color: '#fde68a', lineHeight: '1.7' }}>{boardReport.executive_summary}</p>
            <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '8px' }}>Generated: {new Date(boardReport.generated_at).toLocaleString()}</div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            {boardReport.risk_summary && (
              <div className="glass-panel" style={{ padding: '18px' }}>
                <h4 style={{ fontSize: '13px', fontWeight: '700', color: '#f87171', marginBottom: '12px' }}>⚠️ Risk Summary</h4>
                <div style={{ display: 'flex', gap: '10px' }}>
                  {[['Critical', boardReport.risk_summary.critical, '#f43f5e'], ['High', boardReport.risk_summary.high, '#f97316'], ['Total', boardReport.risk_summary.total, '#6b7280']].map(([k, v, c]: any) => (
                    <div key={k} style={{ flex: 1, textAlign: 'center', padding: '10px', background: `${c}11`, borderRadius: '6px' }}>
                      <div style={{ fontSize: '20px', fontWeight: '800', color: c }}>{v}</div>
                      <div style={{ fontSize: '10px', color: '#9ca3af' }}>{k}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {boardReport.financial_indicators && (
              <div className="glass-panel" style={{ padding: '18px' }}>
                <h4 style={{ fontSize: '13px', fontWeight: '700', color: '#34d399', marginBottom: '12px' }}>💰 Financial Indicators</h4>
                {Object.entries(boardReport.financial_indicators).map(([k, v]: any) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '12px' }}>
                    <span style={{ color: '#9ca3af' }}>{k.replace(/_/g, ' ')}</span>
                    <span style={{ color: '#34d399', fontWeight: '700' }}>{v}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {boardReport.growth_opportunities?.length > 0 && (
            <div className="glass-panel" style={{ padding: '18px' }}>
              <h4 style={{ fontSize: '13px', fontWeight: '700', color: '#34d399', marginBottom: '12px' }}>🚀 Growth Opportunities</h4>
              {boardReport.growth_opportunities.map((o: string, i: number) => (
                <div key={i} style={{ display: 'flex', gap: '8px', padding: '10px', marginBottom: '6px', background: 'rgba(16,185,129,0.05)', borderRadius: '6px' }}>
                  <ChevronRight size={14} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span style={{ fontSize: '13px', color: '#d1fae5' }}>{o}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
