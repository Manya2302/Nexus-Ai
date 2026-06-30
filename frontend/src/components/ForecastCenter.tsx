import React, { useState, useEffect } from 'react';
import { TrendingUp, AlertTriangle, RefreshCw, Calendar, Clock, ShieldAlert } from 'lucide-react';

const API = 'http://127.0.0.1:8000/api/v1';
const authHeader = () => ({ Authorization: `Bearer ${localStorage.getItem('nexus_token')}` });

const probColor = (p: number) => p > 70 ? '#f43f5e' : p > 45 ? '#f97316' : p > 20 ? '#f59e0b' : '#10b981';

export const ForecastCenter: React.FC = () => {
  const [forecast, setForecast] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/intelligence/forecast`, { headers: authHeader() });
      if (r.ok) setForecast(await r.json());
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <TrendingUp size={28} color="#10b981" />
          <div>
            <h2 style={{ fontSize: '22px', fontWeight: '800', margin: 0 }}>Organizational Forecast Center</h2>
            <p style={{ fontSize: '13px', color: '#9ca3af', margin: 0 }}>30-day predictive analysis of project delivery and resource risk</p>
          </div>
        </div>
        <button onClick={load} disabled={loading} className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh Forecast
        </button>
      </div>

      {loading && !forecast && (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '60px', color: '#9ca3af' }}>
          <RefreshCw size={24} className="animate-spin" style={{ marginRight: 10 }} /> Generating 30-day forecast...
        </div>
      )}

      {forecast && (
        <>
          {/* Summary Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '14px' }}>
            {[
              { label: 'Avg Delay Prob.', value: `${forecast.overall_delay_probability}%`, color: probColor(forecast.overall_delay_probability) },
              { label: 'High Risk Projects', value: forecast.high_risk_projects, color: '#f43f5e' },
              { label: 'Projects Tracked', value: forecast.total_projects_tracked, color: '#8b5cf6' },
              { label: 'Resource Shortage', value: forecast.resource_shortage_risk, color: '#f59e0b' },
            ].map((k, i) => (
              <div key={i} style={{ background: `${k.color}11`, border: `1px solid ${k.color}33`, padding: '16px', borderRadius: '10px' }}>
                <div style={{ fontSize: '11px', color: '#9ca3af', textTransform: 'uppercase', fontWeight: '600', marginBottom: '6px' }}>{k.label}</div>
                <div style={{ fontSize: '22px', fontWeight: '800', color: k.color }}>{k.value}</div>
              </div>
            ))}
          </div>

          {/* Next Month Narrative */}
          <div style={{ background: 'rgba(16,185,129,0.05)', border: '1px solid rgba(16,185,129,0.2)', padding: '20px', borderRadius: '12px' }}>
            <h3 style={{ fontSize: '14px', color: '#34d399', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
              📊 Next 30-Day Prediction
            </h3>
            <p style={{ fontSize: '14px', color: '#d1fae5', lineHeight: '1.7' }}>{forecast.next_month_prediction}</p>
            <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '10px' }}>Generated: {new Date(forecast.generated_at).toLocaleString()}</div>
          </div>

          {/* Project Forecasts */}
          <div className="glass-panel" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '700', marginBottom: '16px' }}>Project Delivery Forecasts</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {forecast.project_forecasts.map((p: any, i: number) => {
                const color = probColor(p.delay_probability);
                return (
                  <div key={i} style={{ padding: '18px', borderRadius: '10px', background: `${color}08`, border: `1px solid ${color}33` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                      <div>
                        <h4 style={{ fontSize: '15px', fontWeight: '700', color: '#f3f4f6', margin: 0 }}>{p.project_name}</h4>
                        <span className={`badge ${p.current_status === 'On Track' ? 'badge-emerald' : 'badge-rose'}`} style={{ marginTop: '4px', display: 'inline-block', fontSize: '10px' }}>
                          {p.current_status}
                        </span>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '28px', fontWeight: '800', color, lineHeight: '1' }}>{p.delay_probability}%</div>
                        <div style={{ fontSize: '11px', color: '#9ca3af' }}>delay probability</div>
                      </div>
                    </div>

                    {/* Delay probability bar */}
                    <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '3px', overflow: 'hidden', marginBottom: '12px' }}>
                      <div style={{ width: `${p.delay_probability}%`, height: '100%', background: color, transition: 'width 0.6s ease' }} />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', fontSize: '12px' }}>
                      <div>
                        <div style={{ color: '#9ca3af', marginBottom: '2px' }}>Expected Delay</div>
                        <div style={{ color: color, fontWeight: '700' }}>+{p.expected_delay_days} days</div>
                      </div>
                      <div>
                        <div style={{ color: '#9ca3af', marginBottom: '2px' }}>Est. Completion</div>
                        <div style={{ color: '#f3f4f6', fontWeight: '600' }}>{p.estimated_completion}</div>
                      </div>
                      <div>
                        <div style={{ color: '#9ca3af', marginBottom: '2px' }}>Velocity</div>
                        <div style={{ color: p.velocity > 0.85 ? '#10b981' : '#f59e0b', fontWeight: '700' }}>{(p.velocity * 100).toFixed(0)}%</div>
                      </div>
                    </div>

                    {p.root_causes.length > 0 && (
                      <div style={{ marginTop: '10px', padding: '10px', background: 'rgba(0,0,0,0.2)', borderRadius: '6px', fontSize: '12px' }}>
                        <span style={{ color: '#9ca3af' }}>Root Causes: </span>
                        {p.root_causes.map((c: string, j: number) => (
                          <span key={j} className="badge badge-rose" style={{ fontSize: '9px', marginRight: 4 }}>{c}</span>
                        ))}
                      </div>
                    )}

                    <div style={{ marginTop: '8px', display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
                      <ShieldAlert size={13} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
                      <p style={{ fontSize: '12px', color: '#34d399', margin: 0 }}>{p.mitigation}</p>
                    </div>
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
