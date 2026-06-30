import React, { useState, useEffect } from 'react';
import { Brain, TrendingUp, DollarSign, Target, Award, Check, X, ChevronRight, Sparkles } from 'lucide-react';

const API = 'http://127.0.0.1:8000/api/v1';
const authHeader = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('nexus_token')}` });

const TEMPLATES = [
  "Should we expand the engineering team?",
  "Should we launch Product X next month?",
  "How should we reduce operational costs?",
  "What should leadership prioritize this quarter?",
  "Should we invest more in AI/ML capabilities?",
];

export const StrategicCenter: React.FC = () => {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [recommendation, setRecommendation] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [feedbackSent, setFeedbackSent] = useState(false);

  useEffect(() => { loadHistory(); }, []);

  const loadHistory = async () => {
    try {
      const r = await fetch(`${API}/intelligence/strategic/history`, { headers: authHeader() });
      if (r.ok) setHistory(await r.json());
    } catch {}
  };

  const handleAsk = async (q?: string) => {
    const query = q || question;
    if (!query.trim()) return;
    setQuestion(query);
    setLoading(true);
    setRecommendation(null);
    setFeedbackSent(false);
    try {
      const r = await fetch(`${API}/intelligence/strategic/recommend`, {
        method: 'POST', headers: authHeader(), body: JSON.stringify({ question: query })
      });
      if (r.ok) { const data = await r.json(); setRecommendation(data); loadHistory(); }
    } catch {}
    setLoading(false);
  };

  const handleFeedback = async (type: 'accepted' | 'rejected') => {
    if (!recommendation) return;
    await fetch(`${API}/intelligence/strategic/feedback`, {
      method: 'POST', headers: authHeader(),
      body: JSON.stringify({ id: recommendation.id, feedback: type })
    });
    setFeedbackSent(true);
    loadHistory();
  };

  const riskColor = (r: string) =>
    r === 'Critical' ? '#f43f5e' : r === 'High' ? '#f97316' : r === 'Medium' ? '#f59e0b' : '#10b981';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <Brain size={28} color="#8b5cf6" />
        <div>
          <h2 style={{ fontSize: '22px', fontWeight: '800', margin: 0 }}>Strategic Intelligence Center</h2>
          <p style={{ fontSize: '13px', color: '#9ca3af', margin: 0 }}>AI-powered virtual executive advisor with ROI analysis and learning feedback</p>
        </div>
      </div>

      {/* Input */}
      <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', gap: '12px' }}>
          <input
            value={question}
            onChange={e => setQuestion(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAsk()}
            placeholder="Ask your strategic advisor: 'Should we expand the engineering team?'"
            className="glass-input" style={{ flex: 1 }}
          />
          <button onClick={() => handleAsk()} disabled={loading} className="btn-primary" style={{ padding: '0 24px', whiteSpace: 'nowrap' }}>
            {loading ? 'Analyzing...' : <><Brain size={16} style={{ marginRight: 6 }} />Analyze</>}
          </button>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '11px', color: '#6b7280', alignSelf: 'center', fontWeight: '600' }}>TEMPLATES:</span>
          {TEMPLATES.map((t, i) => (
            <button key={i} onClick={() => handleAsk(t)}
              style={{ background: 'none', border: 'none', color: '#8b5cf6', cursor: 'pointer', fontSize: '12px', textDecoration: 'underline', textDecorationStyle: 'dotted' }}
            >{t}</button>
          ))}
        </div>
      </div>

      {recommendation && (
        <div className="glass-panel animate-slide-up" style={{ padding: '28px', borderLeft: '4px solid #8b5cf6', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#a78bfa' }}>Strategic Advisor Framework</span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <span className="badge badge-indigo" style={{ fontSize: '11px' }}>{recommendation.category}</span>
              <span style={{ padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: '700', background: `${riskColor(recommendation.risk_level)}22`, color: riskColor(recommendation.risk_level), border: `1px solid ${riskColor(recommendation.risk_level)}44` }}>
                {recommendation.risk_level} Risk
              </span>
            </div>
          </div>

          <div>
            <div style={{ fontSize: '12px', color: '#9ca3af', fontWeight: '600', textTransform: 'uppercase', marginBottom: '6px' }}>Strategic Recommendation</div>
            <p style={{ fontSize: '18px', fontWeight: '700', color: '#f3f4f6', lineHeight: '1.4' }}>{recommendation.recommendation}</p>
          </div>

          {/* Metrics Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px' }}>
            {[
              { label: 'Confidence', value: `${recommendation.confidence}%`, icon: <Award size={16} color="#8b5cf6" />, color: '#8b5cf6' },
              { label: 'Cost Estimate', value: recommendation.cost_estimate, icon: <DollarSign size={16} color="#f59e0b" />, color: '#f59e0b' },
              { label: 'Predicted ROI', value: recommendation.predicted_roi, icon: <TrendingUp size={16} color="#10b981" />, color: '#10b981' },
            ].map((m, i) => (
              <div key={i} style={{ background: `${m.color}11`, border: `1px solid ${m.color}33`, padding: '14px', borderRadius: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>{m.icon}<span style={{ fontSize: '11px', color: '#9ca3af', fontWeight: '600', textTransform: 'uppercase' }}>{m.label}</span></div>
                <div style={{ fontSize: '18px', fontWeight: '800', color: m.color }}>{m.value}</div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <div style={{ fontSize: '12px', color: '#9ca3af', fontWeight: '600', textTransform: 'uppercase', marginBottom: '6px' }}>Expected Impact</div>
              <p style={{ fontSize: '13px', color: '#d1d5db', lineHeight: '1.5' }}>{recommendation.expected_impact}</p>
            </div>
            <div>
              <div style={{ fontSize: '12px', color: '#9ca3af', fontWeight: '600', textTransform: 'uppercase', marginBottom: '6px' }}>Supporting Evidence</div>
              <p style={{ fontSize: '13px', color: '#d1d5db', lineHeight: '1.5' }}>{recommendation.evidence}</p>
            </div>
          </div>

          {recommendation.alternative_options?.length > 0 && (
            <div>
              <div style={{ fontSize: '12px', color: '#9ca3af', fontWeight: '600', textTransform: 'uppercase', marginBottom: '8px' }}>Alternative Options</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {recommendation.alternative_options.map((opt: string, i: number) => (
                  <div key={i} style={{ display: 'flex', gap: '10px', background: 'rgba(255,255,255,0.02)', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <ChevronRight size={16} color="#8b5cf6" style={{ flexShrink: 0, marginTop: 1 }} />
                    <span style={{ fontSize: '13px', color: '#d1d5db' }}>{opt}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!feedbackSent ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
              <span style={{ fontSize: '13px', color: '#9ca3af' }}>Lock strategic decision (Enterprise Learning Engine):</span>
              <button onClick={() => handleFeedback('accepted')} className="btn-primary" style={{ background: '#10b981', border: 'none', display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', fontSize: '13px' }}>
                <Check size={14} /> Approve
              </button>
              <button onClick={() => handleFeedback('rejected')} style={{ background: '#f43f5e', border: 'none', color: '#fff', display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', fontSize: '13px', borderRadius: '8px', cursor: 'pointer' }}>
                <X size={14} /> Reject
              </button>
            </div>
          ) : (
            <div style={{ background: 'rgba(16,185,129,0.05)', border: '1px solid rgba(16,185,129,0.2)', padding: '12px', borderRadius: '8px', color: '#10b981', fontSize: '13px', textAlign: 'center' }}>
              ✓ Decision locked. Enterprise Learning Engine confidence weights updated.
            </div>
          )}
        </div>
      )}

      {/* History */}
      {history.length > 0 && (
        <div className="glass-panel" style={{ padding: '20px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '700', marginBottom: '16px', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>Strategic Recommendation History</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '360px', overflowY: 'auto' }}>
            {history.map(h => (
              <div key={h.id} style={{ background: 'rgba(255,255,255,0.01)', padding: '14px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span style={{ fontSize: '12px', color: '#a78bfa', fontWeight: '600' }}>{h.category}</span>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <span className="badge badge-indigo" style={{ fontSize: '9px' }}>Confidence: {h.confidence}%</span>
                    <span className="badge badge-purple" style={{ fontSize: '9px' }}>ROI: {h.predicted_roi}</span>
                  </div>
                </div>
                <p style={{ fontSize: '13px', fontWeight: '600', color: '#f3f4f6', marginBottom: '4px' }}>{h.recommendation}</p>
                <p style={{ fontSize: '11px', color: '#9ca3af' }}>{h.question}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
