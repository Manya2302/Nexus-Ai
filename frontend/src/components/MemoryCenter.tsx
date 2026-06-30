import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Brain, Search, HelpCircle, PlusCircle, BookOpen } from 'lucide-react';

export const MemoryCenter: React.FC = () => {
  const [memories, setMemories] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  
  // Explain Delay
  const [delayProject, setDelayProject] = useState('Project Phoenix');
  const [delayExplanation, setDelayExplanation] = useState<string | null>(null);
  const [delayLoading, setDelayLoading] = useState(false);
  const [delaySources, setDelaySources] = useState<string[]>([]);

  // Manual Memory Form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] = useState('decision');
  const [newSource, setNewSource] = useState('Manual Entry');
  const [newMetadata, setNewMetadata] = useState('{}');
  const [formLoading, setFormLoading] = useState(false);

  useEffect(() => {
    loadMemories();
  }, [searchQuery, selectedCategory]);

  const loadMemories = async () => {
    try {
      const data = await api.getMemory(searchQuery, selectedCategory || undefined);
      setMemories(data);
    } catch (e) {
      console.error("Failed to load memories", e);
    }
  };

  const handleExplainDelay = async () => {
    setDelayLoading(true);
    setDelayExplanation(null);
    try {
      const data = await api.explainDelay(delayProject);
      setDelayExplanation(data.explanation);
      setDelaySources(data.sources || []);
    } catch (e: any) {
      alert(e.message || "Failed to fetch delay explanation");
    } finally {
      setDelayLoading(false);
    }
  };

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) {
      alert("Title and content are required.");
      return;
    }
    
    let meta = {};
    try {
      meta = JSON.parse(newMetadata);
    } catch (e) {
      alert("Invalid JSON format in Metadata field.");
      return;
    }

    setFormLoading(true);
    try {
      await api.createMemory({
        title: newTitle,
        content: newContent,
        category: newCategory,
        source: newSource,
        metadata_json: meta
      });
      alert("Memory successfully saved into vector layer!");
      setNewTitle('');
      setNewContent('');
      setNewMetadata('{}');
      setShowAddForm(false);
      loadMemories();
    } catch (e: any) {
      alert(e.message || "Failed to save memory");
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
      {/* Title */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '24px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Brain size={28} color="#10b981" />
            Organizational Memory Center
          </h2>
          <p style={{ fontSize: '14px', color: '#9ca3af', marginTop: '4px' }}>
            Search, record, and synthesize enterprise history. Indexed semantically for Chief & execution agents.
          </p>
        </div>
        <button 
          onClick={() => setShowAddForm(!showAddForm)} 
          className="btn-primary" 
          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
        >
          <PlusCircle size={16} />
          {showAddForm ? "Close Form" : "Record Memory"}
        </button>
      </div>

      {/* Manual Memory Form */}
      {showAddForm && (
        <form onSubmit={handleAddMemory} className="glass-panel animate-slide-up" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '700', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
            Record New Memory Entry
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase' }}>Memory Title</label>
                <input 
                  type="text" 
                  value={newTitle} 
                  onChange={(e) => setNewTitle(e.target.value)} 
                  className="glass-input" 
                  placeholder="e.g. Project Phoenix QA Bottleneck Decision"
                  required
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase' }}>Category</label>
                  <select 
                    value={newCategory} 
                    onChange={(e) => setNewCategory(e.target.value)}
                    style={{ background: '#111827', border: '1px solid var(--border-color)', color: '#f3f4f6', borderRadius: '8px', padding: '10px' }}
                  >
                    <option value="decision">Decision</option>
                    <option value="meeting">Meeting Outcome</option>
                    <option value="technical">Technical Architecture</option>
                    <option value="operational">Operational Change</option>
                  </select>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase' }}>Source</label>
                  <input 
                    type="text" 
                    value={newSource} 
                    onChange={(e) => setNewSource(e.target.value)} 
                    className="glass-input" 
                    placeholder="e.g. Email threads, Slack summary"
                    required
                  />
                </div>
              </div>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase' }}>Metadata JSON</label>
                <input 
                  type="text" 
                  value={newMetadata} 
                  onChange={(e) => setNewMetadata(e.target.value)} 
                  className="glass-input" 
                  placeholder='{"project": "Phoenix", "participants": ["Sarah Connor"]}'
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase' }}>Content Description</label>
                <textarea 
                  value={newContent} 
                  onChange={(e) => setNewContent(e.target.value)} 
                  className="glass-input" 
                  style={{ minHeight: '80px', fontFamily: 'inherit', resize: 'vertical' }}
                  placeholder="Summarize the core facts, timelines, and conclusions of this event..."
                  required
                />
              </div>
            </div>
          </div>
          <button type="submit" disabled={formLoading} className="btn-primary" style={{ alignSelf: 'flex-end', padding: '10px 24px' }}>
            {formLoading ? "Saving to vector layer..." : "Index Memory"}
          </button>
        </form>
      )}

      {/* Grid: Explain Delay Retrospective & Search */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: '30px', alignItems: 'start' }}>
        
        {/* Left: Explain Project Delay Card */}
        <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '700', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <HelpCircle size={18} color="#06b6d4" />
            Explain Project Delay
          </h3>
          <p style={{ fontSize: '13px', color: '#9ca3af' }}>
            The Memory Agent synthesizes historical meeting transcripts, decision logs, and active task statuses to explain specific delay factors.
          </p>

          <div style={{ display: 'flex', gap: '10px' }}>
            <select 
              value={delayProject} 
              onChange={(e) => setDelayProject(e.target.value)}
              style={{ flex: 1, background: '#111827', border: '1px solid var(--border-color)', color: '#f3f4f6', borderRadius: '8px', padding: '10px' }}
            >
              <option value="Project Phoenix">Project Phoenix</option>
              <option value="Core Platform API">Core Platform API</option>
              <option value="Integration Hub v2">Integration Hub v2</option>
            </select>
            <button onClick={handleExplainDelay} disabled={delayLoading} className="btn-primary">
              {delayLoading ? "Analyzing..." : "Synthesize Report"}
            </button>
          </div>

          {delayExplanation && (
            <div className="glass-panel animate-slide-up" style={{ padding: '16px', background: 'rgba(6, 182, 212, 0.05)', border: '1px solid rgba(6, 182, 212, 0.15)', borderRadius: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <BookOpen size={14} color="#06b6d4" />
                <span style={{ fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#06b6d4' }}>Synthesized Explanation</span>
              </div>
              <p style={{ fontSize: '13px', color: '#e5e7eb', whiteSpace: 'pre-line', lineHeight: '1.6' }}>
                {delayExplanation}
              </p>
              {delaySources.length > 0 && (
                <div style={{ marginTop: '12px', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.05)', fontSize: '11px', color: '#9ca3af' }}>
                  <strong>Source References:</strong> {delaySources.join(', ')}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Search & Browse Memories */}
        <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '700', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
            Semantic Memory Explorer
          </h3>

          {/* Search bar */}
          <div style={{ display: 'flex', gap: '10px' }}>
            <div style={{ flex: 1, position: 'relative' }}>
              <Search size={16} color="#6b7280" style={{ position: 'absolute', left: '12px', top: '12px' }} />
              <input 
                type="text" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search semantic history... (e.g. 'why was QA blocked')"
                className="glass-input"
                style={{ paddingLeft: '36px', width: '100%' }}
              />
            </div>
          </div>

          {/* Category Filter Chips */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button 
              onClick={() => setSelectedCategory('')}
              className={`badge ${selectedCategory === '' ? 'badge-indigo' : ''}`}
              style={{ border: 'none', cursor: 'pointer', padding: '6px 12px' }}
            >
              All Categories
            </button>
            {['decision', 'meeting', 'technical', 'operational'].map(cat => (
              <button 
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`badge ${selectedCategory === cat ? 'badge-indigo' : ''}`}
                style={{ border: 'none', cursor: 'pointer', padding: '6px 12px', textTransform: 'capitalize' }}
              >
                {cat === 'meeting' ? 'meeting outcomes' : cat}
              </button>
            ))}
          </div>

          {/* Memories List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '420px', overflowY: 'auto', paddingRight: '4px' }}>
            {memories.length === 0 ? (
              <div style={{ fontSize: '13px', color: '#6b7280', textAlign: 'center', padding: '20px' }}>
                No memory index matched this query. Try different words.
              </div>
            ) : (
              memories.map(mem => (
                <div key={mem.id} style={{ background: 'rgba(255,255,255,0.02)', padding: '16px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                    <h4 style={{ fontSize: '14px', fontWeight: '700', color: '#f3f4f6' }}>{mem.title}</h4>
                    <span className={`badge ${
                      mem.category === 'decision' ? 'badge-emerald' : 
                      mem.category === 'meeting' ? 'badge-indigo' : 
                      mem.category === 'technical' ? 'badge-rose' : 'badge-cyan'
                    }`} style={{ fontSize: '9px', textTransform: 'capitalize' }}>
                      {mem.category}
                    </span>
                  </div>
                  <p style={{ fontSize: '13px', color: '#d1d5db', marginTop: '8px', lineHeight: '1.5' }}>{mem.content}</p>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', fontSize: '11px', color: '#6b7280', borderTop: '1px solid rgba(255,255,255,0.03)', paddingTop: '8px' }}>
                    <span>Source: <strong>{mem.source}</strong></span>
                    <span>{new Date(mem.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
