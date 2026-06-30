import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { GitBranch, Search, Link2, User, Milestone, Calendar, HelpCircle, AlertCircle } from 'lucide-react';

export const GraphExplorer: React.FC = () => {
  const [graphData, setGraphData] = useState<{ nodes: any[]; edges: any[] }>({ nodes: [], edges: [] });
  const [queryText, setQueryText] = useState('');
  const [queryExplanation, setQueryExplanation] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(null);

  useEffect(() => {
    loadGraph();
  }, []);

  const loadGraph = async () => {
    try {
      const data = await api.getKnowledgeGraph();
      setGraphData(data);
    } catch (e) {
      console.error("Failed to load knowledge graph", e);
    }
  };

  const handleQueryGraph = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryText.trim()) return;

    setLoading(true);
    setQueryExplanation(null);
    try {
      const res = await api.queryKnowledgeGraph(queryText);
      setQueryExplanation(res.explanation);
      // Highlight returned nodes/edges if any
      if (res.nodes && res.nodes.length > 0) {
        setGraphData({ nodes: res.nodes, edges: res.edges });
      } else {
        loadGraph();
      }
    } catch (e: any) {
      alert(e.message || "Failed to query graph");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setQueryText('');
    setQueryExplanation(null);
    setSelectedNodeId(null);
    loadGraph();
  };

  // Node styles
  const getNodeColor = (type: string) => {
    switch (type) {
      case 'Employee': return '#3b82f6'; // blue
      case 'Project': return '#10b981'; // emerald
      case 'Meeting': return '#6366f1'; // indigo
      case 'Decision': return '#f43f5e'; // rose
      case 'Task': return '#8b5cf6'; // violet
      case 'Outcome': return '#06b6d4'; // teal
      default: return '#9ca3af';
    }
  };

  const getNodeIcon = (type: string) => {
    switch (type) {
      case 'Employee': return <User size={14} color="#3b82f6" />;
      case 'Project': return <Milestone size={14} color="#10b981" />;
      case 'Meeting': return <Calendar size={14} color="#6366f1" />;
      case 'Decision': return <HelpCircle size={14} color="#f43f5e" />;
      case 'Task': return <Link2 size={14} color="#8b5cf6" />;
      default: return <GitBranch size={14} color="#06b6d4" />;
    }
  };

  const nodeMap = React.useMemo(() => {
    const map = new Map<number, any>();
    graphData.nodes.forEach(n => map.set(n.id, n));
    return map;
  }, [graphData.nodes]);

  // Find connections
  const connectedNodeIds = React.useMemo(() => {
    if (selectedNodeId === null) return new Set<number>();
    const ids = new Set<number>([selectedNodeId]);
    graphData.edges.forEach(edge => {
      if (edge.source_node_id === selectedNodeId) {
        ids.add(edge.target_node_id);
      }
      if (edge.target_node_id === selectedNodeId) {
        ids.add(edge.source_node_id);
      }
    });
    return ids;
  }, [selectedNodeId, graphData.edges]);

  const activeEdges = React.useMemo(() => {
    if (selectedNodeId === null) return graphData.edges;
    return graphData.edges.filter(edge => 
      edge.source_node_id === selectedNodeId || edge.target_node_id === selectedNodeId
    );
  }, [selectedNodeId, graphData.edges]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
      
      {/* Title */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '24px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <GitBranch size={28} color="#8b5cf6" />
            Knowledge Graph Explorer
          </h2>
          <p style={{ fontSize: '14px', color: '#9ca3af', marginTop: '4px' }}>
            Inspect organizational mapping: Employee ➔ Project ➔ Meeting ➔ Decision ➔ Task ➔ Outcome.
          </p>
        </div>
        {selectedNodeId !== null || queryExplanation !== null ? (
          <button onClick={handleReset} className="btn-secondary" style={{ padding: '8px 16px' }}>
            Clear Filters
          </button>
        ) : null}
      </div>

      {/* Relations Query Bar */}
      <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <h3 style={{ fontSize: '14px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#9ca3af' }}>
          Query Relationship Pathways
        </h3>
        <form onSubmit={handleQueryGraph} style={{ display: 'flex', gap: '12px' }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <Search size={16} color="#6b7280" style={{ position: 'absolute', left: '12px', top: '12px' }} />
            <input 
              type="text" 
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Query relational connection... (e.g. 'Who approved the postpone decision?' or 'Which meeting affects Project Phoenix?')"
              className="glass-input"
              style={{ paddingLeft: '36px', width: '100%' }}
              required
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary" style={{ padding: '0 24px' }}>
            {loading ? "Searching Graph..." : "Query"}
          </button>
        </form>

        {queryExplanation && (
          <div className="glass-panel animate-slide-up" style={{ padding: '16px', background: 'rgba(139, 92, 246, 0.05)', border: '1px solid rgba(139, 92, 246, 0.2)', borderRadius: '10px', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
            <AlertCircle size={18} color="#8b5cf6" style={{ marginTop: '2px', flexShrink: 0 }} />
            <div>
              <span style={{ fontSize: '11px', fontWeight: '700', color: '#8b5cf6', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                Relational Pathway Explanation
              </span>
              <p style={{ fontSize: '13px', color: '#e5e7eb', lineHeight: '1.5', whiteSpace: 'pre-line' }}>
                {queryExplanation}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Graph Visualizer Section */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '30px', alignItems: 'start' }}>
        
        {/* Left: Interactive Node Canvas Map */}
        <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '700', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
            Interactive Directory Nodes
          </h3>
          <p style={{ fontSize: '12px', color: '#6b7280' }}>
            Click on any node to isolate and highlight all immediate dependencies and active associations.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
            {graphData.nodes.map(node => {
              const isSelected = selectedNodeId === node.id;
              const isConnected = selectedNodeId === null || connectedNodeIds.has(node.id);
              const nodeColor = getNodeColor(node.node_type);

              return (
                <div 
                  key={node.id}
                  onClick={() => setSelectedNodeId(isSelected ? null : node.id)}
                  style={{
                    background: isSelected ? `${nodeColor}15` : 'rgba(255,255,255,0.02)',
                    border: isSelected ? `2px solid ${nodeColor}` : (isConnected ? '1px solid var(--border-color)' : '1px solid rgba(255,255,255,0.02)'),
                    padding: '16px',
                    borderRadius: '12px',
                    cursor: 'pointer',
                    opacity: isConnected ? 1 : 0.25,
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '9px', fontWeight: '700', textTransform: 'uppercase', color: nodeColor }}>
                      {node.node_type}
                    </span>
                    {getNodeIcon(node.node_type)}
                  </div>
                  
                  <span style={{ fontSize: '13px', fontWeight: '700', color: '#f3f4f6', wordBreak: 'break-word' }}>
                    {node.name}
                  </span>
                  
                  {node.properties && Object.keys(node.properties).length > 0 && (
                    <div style={{ fontSize: '10px', color: '#6b7280', borderTop: '1px solid rgba(255,255,255,0.03)', paddingTop: '4px', marginTop: '2px' }}>
                      {Object.entries(node.properties).slice(0, 1).map(([k, v]: any) => (
                        <div key={k}>{k}: <strong>{v}</strong></div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Path Relationships List */}
        <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '700', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
            {selectedNodeId !== null ? "Dependencies List" : "Pathways Mapping"}
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '420px', overflowY: 'auto', paddingRight: '4px' }}>
            {activeEdges.length === 0 ? (
              <div style={{ fontSize: '12px', color: '#6b7280', textAlign: 'center', padding: '20px' }}>
                No relationships mapped for this node.
              </div>
            ) : (
              activeEdges.map(edge => {
                const src = nodeMap.get(edge.source_node_id);
                const tgt = nodeMap.get(edge.target_node_id);
                if (!src || !tgt) return null;

                return (
                  <div 
                    key={edge.id}
                    style={{ 
                      background: 'rgba(255,255,255,0.01)', 
                      padding: '12px 14px', 
                      borderRadius: '8px', 
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: '#9ca3af' }}>
                      <span style={{ color: getNodeColor(src.node_type), fontWeight: '600' }}>
                        {src.name} ({src.node_type})
                      </span>
                    </div>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', margin: '4px 0' }}>
                      <span className="badge badge-purple" style={{ fontSize: '8px', padding: '2px 6px' }}>
                        {edge.relation_type}
                      </span>
                      <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-color)' }}></div>
                    </div>
                    
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: '#9ca3af' }}>
                      <span style={{ color: getNodeColor(tgt.node_type), fontWeight: '600' }}>
                        {tgt.name} ({tgt.node_type})
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
