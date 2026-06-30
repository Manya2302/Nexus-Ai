import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Sparkles, Check, X, ShieldAlert, Award } from 'lucide-react';

export const DecisionCenter: React.FC = () => {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [recommendation, setRecommendation] = useState<any | null>(null);
  const [decisionHistory, setDecisionHistory] = useState<any[]>([]);
  const [feedbackRegistered, setFeedbackRegistered] = useState(false);

  useEffect(() => {
    loadDecisions();
  }, []);

  const loadDecisions = async () => {
    try {
      const data = await api.getDecisions();
      setDecisionHistory(data);
    } catch (e) {
      console.error("Failed to load decisions", e);
    }
  };

  const handleConsultAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;

    setLoading(true);
    setRecommendation(null);
    setFeedbackRegistered(false);

    try {
      const data = await api.askDecision(question);
      setRecommendation(data);
      loadDecisions();
    } catch (e: any) {
      alert(e.message || "Failed to get recommendation");
    } finally {
      setLoading(false);
    }
  };

  const handleFeedback = async (type: 'accepted' | 'rejected') => {
    if (!recommendation) return;

    try {
      await api.submitDecisionFeedback({
        recommendation_text: recommendation.recommendation,
        context_query: question,
        confidence_score: recommendation.confidence,
        feedback: type
      });
      setFeedbackRegistered(true);
      alert(`Decision ${type}. Learning loop updated model confidence weight multipliers.`);
      loadDecisions();
    } catch (e: any) {
      alert(e.message || "Failed to register feedback");
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
      {/* Title */}
      <div>
        <h2 style={{ fontSize: '24px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Sparkles size={28} color="#6366f1" />
          Decision Intelligence Center
        </h2>
        <p style={{ fontSize: '14px', color: '#9ca3af', marginTop: '4px' }}>
          Formulate strategic recommendations. Backed by the AI Recommendation Framework and reinforcement learning loops.
        </p>
      </div>

      {/* Main Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '30px', alignItems: 'start' }}>
        
        {/* Left Column: Ask & Current Recommendation */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
          
          {/* Question Form */}
          <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '700', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
              Consult Strategic Advisor
            </h3>
            <form onSubmit={handleConsultAgent} style={{ display: 'flex', gap: '12px' }}>
              <input 
                type="text" 
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask advice: 'Should we launch next month?' or 'Should we hire developers?'"
                className="glass-input"
                style={{ flex: 1 }}
                required
              />
              <button type="submit" disabled={loading} className="btn-primary" style={{ padding: '0 24px' }}>
                {loading ? "Analyzing..." : "Analyze Scenario"}
              </button>
            </form>
            
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '11px', color: '#6b7280', alignSelf: 'center', fontWeight: '600' }}>TEMPLATES:</span>
              <button 
                onClick={() => setQuestion("Should we increase engineering headcount for Team Alpha?")}
                style={{ background: 'none', border: 'none', color: '#06b6d4', cursor: 'pointer', fontSize: '12px' }}
              >
                Engineering headcount
              </button>
              <span style={{ color: '#4b5563' }}>•</span>
              <button 
                onClick={() => setQuestion("Should we launch Product X next month?")}
                style={{ background: 'none', border: 'none', color: '#06b6d4', cursor: 'pointer', fontSize: '12px' }}
              >
                Launch Product X
              </button>
              <span style={{ color: '#4b5563' }}>•</span>
              <button 
                onClick={() => setQuestion("Which team has the highest burnout and load risk?")}
                style={{ background: 'none', border: 'none', color: '#06b6d4', cursor: 'pointer', fontSize: '12px' }}
              >
                Burnout risks
              </button>
            </div>
          </div>

          {/* Current Structured Recommendation Output */}
          {recommendation && (
            <div className="glass-panel animate-slide-up" style={{ padding: '30px', borderLeft: '4px solid #6366f1', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#818cf8' }}>
                  AI Recommendation Framework
                </span>
                
                {/* Confidence Badge */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(99, 102, 241, 0.1)', padding: '6px 12px', borderRadius: '20px', border: '1px solid rgba(99, 102, 241, 0.2)' }}>
                  <Award size={14} color="#818cf8" />
                  <span style={{ fontSize: '12px', fontWeight: '700', color: '#818cf8' }}>
                    Confidence: {recommendation.confidence}%
                  </span>
                </div>
              </div>

              {/* Recommendation */}
              <div>
                <h4 style={{ fontSize: '14px', fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Proposed Decision</h4>
                <p style={{ fontSize: '18px', fontWeight: '700', color: '#f3f4f6', marginTop: '6px', lineHeight: '1.4' }}>
                  {recommendation.recommendation}
                </p>
              </div>

              {/* Evidence */}
              <div>
                <h4 style={{ fontSize: '14px', fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Supporting Evidence</h4>
                <p style={{ fontSize: '14px', color: '#d1d5db', marginTop: '6px', lineHeight: '1.6' }}>
                  {recommendation.evidence}
                </p>
              </div>

              {/* Alternative Options */}
              {recommendation.alternative_options && recommendation.alternative_options.length > 0 && (
                <div>
                  <h4 style={{ fontSize: '14px', fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Alternative Scenarios</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
                    {recommendation.alternative_options.map((opt: string, i: number) => (
                      <div key={i} style={{ display: 'flex', gap: '10px', background: 'rgba(255,255,255,0.02)', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '13px', color: '#d1d5db' }}>
                        <span style={{ color: '#6366f1', fontWeight: '700' }}>Option {i + 1}:</span>
                        <span>{opt}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Risk Level & Impact */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', background: 'rgba(255,255,255,0.01)', padding: '16px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#9ca3af', fontWeight: '700', textTransform: 'uppercase' }}>
                    <ShieldAlert size={14} color="#f59e0b" />
                    Risk Level
                  </div>
                  <span className={`badge ${
                    recommendation.risk_level === 'Critical' ? 'badge-rose' :
                    recommendation.risk_level === 'High' ? 'badge-rose' :
                    recommendation.risk_level === 'Medium' ? 'badge-amber' : 'badge-emerald'
                  }`} style={{ marginTop: '6px', fontSize: '13px', display: 'inline-block' }}>
                    {recommendation.risk_level}
                  </span>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#9ca3af', fontWeight: '700', textTransform: 'uppercase' }}>Expected Impact</div>
                  <p style={{ fontSize: '13px', color: '#d1d5db', marginTop: '6px', lineHeight: '1.4' }}>
                    {recommendation.expected_impact}
                  </p>
                </div>
              </div>

              {/* Acceptance Feedback Loop */}
              {!feedbackRegistered ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginTop: '10px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                  <span style={{ fontSize: '13px', color: '#9ca3af' }}>Lock decision outcome (Reinforcement Learning):</span>
                  <button 
                    onClick={() => handleFeedback('accepted')} 
                    className="btn-primary" 
                    style={{ background: '#10b981', border: 'none', display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 16px', fontSize: '13px' }}
                  >
                    <Check size={14} /> Accept Recommendation
                  </button>
                  <button 
                    onClick={() => handleFeedback('rejected')} 
                    className="btn-secondary" 
                    style={{ background: '#f43f5e', border: 'none', color: '#ffffff', display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 16px', fontSize: '13px' }}
                  >
                    <X size={14} /> Reject Recommendation
                  </button>
                </div>
              ) : (
                <div style={{ background: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.2)', padding: '12px', borderRadius: '8px', color: '#10b981', fontSize: '13px', textAlign: 'center', marginTop: '10px' }}>
                  ✓ Feedback submitted. Model confidence multiplier updated successfully.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Strategic Decision Log */}
        <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '700', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
            Strategic Decisions Log
          </h3>
          <p style={{ fontSize: '13px', color: '#9ca3af' }}>
            Audit trace of proposed and resolved strategic choices across the organization.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '520px', overflowY: 'auto', paddingRight: '4px' }}>
            {decisionHistory.length === 0 ? (
              <div style={{ fontSize: '12px', color: '#6b7280', textAlign: 'center', padding: '20px' }}>
                No historic decisions compiled yet.
              </div>
            ) : (
              decisionHistory.map(dec => (
                <div key={dec.id} style={{ background: 'rgba(255,255,255,0.01)', padding: '14px', borderRadius: '10px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="badge badge-indigo" style={{ fontSize: '9px' }}>{dec.category}</span>
                    <span style={{ fontSize: '10px', color: '#6b7280' }}>{new Date(dec.created_at).toLocaleDateString()}</span>
                  </div>
                  <h4 style={{ fontSize: '13px', fontWeight: '700', color: '#f3f4f6' }}>{dec.title}</h4>
                  <p style={{ fontSize: '12px', color: '#9ca3af', lineHeight: '1.4' }}>{dec.description}</p>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: '#6b7280', borderTop: '1px solid rgba(255,255,255,0.03)', paddingTop: '6px' }}>
                    <span>Confidence Score: <strong style={{ color: '#818cf8' }}>{dec.confidence_score}%</strong></span>
                    <span className={`badge ${dec.status === 'Approved' ? 'badge-emerald' : 'badge-cyan'}`} style={{ fontSize: '9px' }}>
                      {dec.status}
                    </span>
                  </div>
                  
                  {dec.outcome && (
                    <div style={{ marginTop: '8px', padding: '10px', background: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: '8px' }}>
                      <h5 style={{ fontSize: '11px', color: '#10b981', textTransform: 'uppercase', marginBottom: '4px' }}>Outcome / Result</h5>
                      <p style={{ fontSize: '12px', color: '#d1fae5' }}>{dec.outcome}</p>
                      {dec.success_metrics && Object.keys(dec.success_metrics).length > 0 && (
                        <div style={{ display: 'flex', gap: '8px', marginTop: '6px', flexWrap: 'wrap' }}>
                          {Object.entries(dec.success_metrics).map(([k, v]: [string, any]) => (
                            <span key={k} className="badge badge-emerald" style={{ fontSize: '9px' }}>{k.replace(/_/g, ' ')}: {v}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
