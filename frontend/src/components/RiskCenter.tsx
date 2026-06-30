import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export const RiskCenter: React.FC = () => {
  const [risks, setRisks] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadRisks();
  }, []);

  const loadRisks = async () => {
    try {
      const data = await api.getRisks();
      setRisks(data);
    } catch (e) {
      console.error("Failed to load risks", e);
    }
  };

  const handleScan = async () => {
    setLoading(true);
    try {
      const freshRisks = await api.triggerRiskScan();
      setRisks(freshRisks);
      alert("Organizational risk assessment successfully updated!");
    } catch (e: any) {
      alert(e.message || "Failed to scan risks");
    } finally {
      setLoading(false);
    }
  };

  // Aggregations
  const criticalCount = risks.filter(r => r.level === 'Critical').length;
  const highCount = risks.filter(r => r.level === 'High').length;
  const mediumCount = risks.filter(r => r.level === 'Medium').length;
  const lowCount = risks.filter(r => r.level === 'Low').length;

  const getRiskColor = (level: string) => {
    switch (level) {
      case 'Critical': return '#f43f5e'; // rose/red
      case 'High': return '#f97316'; // orange
      case 'Medium': return '#f59e0b'; // amber/yellow
      case 'Low': return '#10b981'; // emerald/green
      default: return '#9ca3af';
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
      
      {/* Title Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '24px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <AlertTriangle size={28} color="#f97316" />
            Risk Intelligence Center
          </h2>
          <p style={{ fontSize: '14px', color: '#9ca3af', marginTop: '4px' }}>
            Predict delays, task overloading, and communication breakdowns via active signals audits.
          </p>
        </div>
        <button 
          onClick={handleScan} 
          disabled={loading} 
          className="btn-primary" 
          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          {loading ? "Scanning Database..." : "Scan Risks"}
        </button>
      </div>

      {/* Metric aggregate blocks */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px' }}>
        <div className="glass-panel" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '4px', borderLeft: '4px solid #f43f5e' }}>
          <span style={{ fontSize: '11px', fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase' }}>Critical Risks</span>
          <span style={{ fontSize: '28px', fontWeight: '800', color: '#f43f5e' }}>{criticalCount}</span>
        </div>
        <div className="glass-panel" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '4px', borderLeft: '4px solid #f97316' }}>
          <span style={{ fontSize: '11px', fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase' }}>High Risks</span>
          <span style={{ fontSize: '28px', fontWeight: '800', color: '#f97316' }}>{highCount}</span>
        </div>
        <div className="glass-panel" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '4px', borderLeft: '4px solid #f59e0b' }}>
          <span style={{ fontSize: '11px', fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase' }}>Medium Risks</span>
          <span style={{ fontSize: '28px', fontWeight: '800', color: '#f59e0b' }}>{mediumCount}</span>
        </div>
        <div className="glass-panel" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '4px', borderLeft: '4px solid #10b981' }}>
          <span style={{ fontSize: '11px', fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase' }}>Low Risks</span>
          <span style={{ fontSize: '28px', fontWeight: '800', color: '#10b981' }}>{lowCount}</span>
        </div>
      </div>

      {/* Risks List layout */}
      <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <h3 style={{ fontSize: '16px', fontWeight: '700', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
          Active Threats Index
        </h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {risks.length === 0 ? (
            <div style={{ fontSize: '13px', color: '#6b7280', textAlign: 'center', padding: '40px' }}>
              ✓ No active risks detected. Run a scan to analyze database metrics.
            </div>
          ) : (
            risks.map(risk => (
              <div 
                key={risk.id} 
                className="glass-panel" 
                style={{ 
                  padding: '20px', 
                  borderLeft: `4px solid ${getRiskColor(risk.level)}`,
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'flex-start',
                  gap: '20px'
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="badge" style={{ backgroundColor: 'rgba(255,255,255,0.05)', color: '#9ca3af', fontSize: '10px' }}>
                      {risk.category}
                    </span>
                    <span style={{ fontSize: '11px', color: '#6b7280' }}>
                      Affected: <strong>{risk.affected_team}</strong>
                    </span>
                  </div>
                  
                  <h4 style={{ fontSize: '16px', fontWeight: '700', color: '#f3f4f6' }}>{risk.title}</h4>
                  <p style={{ fontSize: '13px', color: '#9ca3af', lineHeight: '1.5' }}>{risk.description}</p>
                  
                  {/* Mitigation Advice block */}
                  <div style={{ marginTop: '6px', background: 'rgba(255, 255, 255, 0.02)', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <strong style={{ fontSize: '11px', color: '#06b6d4', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>
                      Mitigation Recommendation
                    </strong>
                    <span style={{ fontSize: '13px', color: '#d1d5db' }}>{risk.recommendation}</span>
                  </div>
                </div>

                {/* Score indicators */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', minWidth: '100px' }}>
                  <div style={{ 
                    width: '60px', 
                    height: '60px', 
                    borderRadius: '50%', 
                    border: `3px solid ${getRiskColor(risk.level)}`,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'rgba(0,0,0,0.2)'
                  }}>
                    <span style={{ fontSize: '16px', fontWeight: '800', color: '#f3f4f6' }}>{risk.score}</span>
                    <span style={{ fontSize: '8px', color: '#9ca3af', textTransform: 'uppercase', fontWeight: '700' }}>Score</span>
                  </div>
                  
                  <span className="badge" style={{ 
                    backgroundColor: `${getRiskColor(risk.level)}20`, 
                    color: getRiskColor(risk.level), 
                    border: `1px solid ${getRiskColor(risk.level)}40`,
                    fontSize: '11px',
                    fontWeight: '700'
                  }}>
                    {risk.level}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
