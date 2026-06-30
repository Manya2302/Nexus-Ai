import React, { useState } from 'react';
import { Activity, Play, AlertTriangle, Users, GitBranch, ArrowRight, ShieldAlert, CheckCircle } from 'lucide-react';
import { api } from '../services/api';

export const DigitalTwin: React.FC = () => {
  const [scenario, setScenario] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const predefinedScenarios = [
    "What happens if Team Alpha loses 3 engineers?",
    "What happens if we delay the Product X launch?",
    "What happens if the Q4 budget is cut by 20%?"
  ];

  const handleSimulate = async (simScenario: string) => {
    if (!simScenario.trim()) return;
    setScenario(simScenario);
    setLoading(true);
    try {
      // Simulate API call to backend /simulate
      const response = await fetch('http://127.0.0.1:8000/api/v1/intelligence/simulate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('nexus_token')}`
        },
        body: JSON.stringify({ scenario: simScenario })
      });
      if (response.ok) {
        const data = await response.json();
        setResult(data);
      } else {
        alert("Failed to run simulation.");
      }
    } catch (e) {
      console.error(e);
      alert("Error connecting to Digital Twin Simulation Engine.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: '24px', color: '#f3f4f6' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <Activity size={28} color="#8b5cf6" />
        <h2 style={{ fontSize: '24px', fontWeight: 'bold', margin: 0 }}>Organizational Digital Twin</h2>
      </div>

      <div style={{ marginBottom: '32px' }}>
        <p style={{ color: '#9ca3af', marginBottom: '16px' }}>
          Phase 4 Simulation Engine: Predict cascading organizational impacts of hypothetical scenarios before they happen.
        </p>

        <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
          <input 
            type="text" 
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
            placeholder="Type a 'what-if' scenario..."
            style={{ 
              flex: 1, 
              padding: '12px 16px', 
              borderRadius: '8px', 
              background: 'rgba(255,255,255,0.05)', 
              border: '1px solid rgba(255,255,255,0.1)',
              color: '#fff'
            }}
            onKeyDown={(e) => e.key === 'Enter' && handleSimulate(scenario)}
          />
          <button 
            onClick={() => handleSimulate(scenario)}
            style={{
              padding: '12px 24px',
              borderRadius: '8px',
              background: '#8b5cf6',
              color: '#fff',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontWeight: 'bold'
            }}
            disabled={loading}
          >
            {loading ? <Activity className="animate-spin" size={18} /> : <Play size={18} />}
            Simulate
          </button>
        </div>

        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          {predefinedScenarios.map((s, idx) => (
            <button 
              key={idx}
              onClick={() => handleSimulate(s)}
              style={{
                padding: '8px 16px',
                borderRadius: '20px',
                background: 'rgba(139, 92, 246, 0.1)',
                color: '#c4b5fd',
                border: '1px solid rgba(139, 92, 246, 0.2)',
                fontSize: '14px',
                cursor: 'pointer'
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {result && (
        <div className="animate-slide-up" style={{ 
          background: 'rgba(17, 24, 39, 0.7)', 
          borderRadius: '12px', 
          border: '1px solid rgba(139, 92, 246, 0.3)',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <h3 style={{ fontSize: '18px', color: '#c4b5fd', marginBottom: '8px' }}>Simulation Results</h3>
              <p style={{ fontSize: '16px', fontWeight: '500' }}>"{result.scenario}"</p>
            </div>
            <div style={{ 
              padding: '6px 12px', 
              borderRadius: '20px', 
              background: result.risk_level === 'Critical' ? 'rgba(239, 68, 68, 0.2)' : result.risk_level === 'High' ? 'rgba(249, 115, 22, 0.2)' : 'rgba(234, 179, 8, 0.2)',
              color: result.risk_level === 'Critical' ? '#fca5a5' : result.risk_level === 'High' ? '#fdba74' : '#fde047',
              border: `1px solid ${result.risk_level === 'Critical' ? 'rgba(239, 68, 68, 0.3)' : result.risk_level === 'High' ? 'rgba(249, 115, 22, 0.3)' : 'rgba(234, 179, 8, 0.3)'}`,
              fontWeight: 'bold',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <ShieldAlert size={16} />
              {result.risk_level} Risk Level
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
            <div style={{ padding: '16px', background: 'rgba(0,0,0,0.3)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <AlertTriangle size={16} color="#f87171" /> Project Delay
              </div>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#f87171' }}>+{result.project_delay_days} days</div>
            </div>

            <div style={{ padding: '16px', background: 'rgba(0,0,0,0.3)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Users size={16} color="#60a5fa" /> Affected Teams
              </div>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#60a5fa' }}>{result.affected_teams} Teams</div>
            </div>

            <div style={{ padding: '16px', background: 'rgba(0,0,0,0.3)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <GitBranch size={16} color="#34d399" /> Affected Projects
              </div>
              <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#34d399' }}>
                {result.affected_projects.length} Projects
              </div>
              <div style={{ fontSize: '12px', color: '#9ca3af', marginTop: '4px' }}>
                {result.affected_projects.join(", ")}
              </div>
            </div>
          </div>

          <div style={{ background: 'rgba(0,0,0,0.3)', padding: '16px', borderRadius: '8px', borderLeft: '4px solid #8b5cf6' }}>
            <h4 style={{ color: '#c4b5fd', marginBottom: '8px', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Cascading Impact Analysis</h4>
            <p style={{ color: '#e5e7eb', lineHeight: '1.6' }}>{result.impact_description}</p>
          </div>

          <div style={{ background: 'rgba(16, 185, 129, 0.1)', padding: '16px', borderRadius: '8px', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
            <h4 style={{ color: '#34d399', marginBottom: '8px', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <CheckCircle size={16} /> Recommended Mitigation
            </h4>
            <p style={{ color: '#d1fae5', lineHeight: '1.6' }}>{result.recommended_mitigation}</p>
          </div>
        </div>
      )}
    </div>
  );
};
