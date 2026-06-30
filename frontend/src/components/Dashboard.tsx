import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import type { User, Task, Agent, Conversation, PlanStep } from '../types';
import { 
  LayoutDashboard, ListTodo, Users, Brain, LogOut, 
  Mic, MicOff, Send, CheckCircle2, Circle, AlertCircle, Clock, 
  ArrowRight, Sparkles, ToggleLeft, ToggleRight, Database, UserCheck,
  Link2, FileText, GitBranch, Activity
} from 'lucide-react';
import { IntegrationsHub } from './IntegrationsHub';
import { AuditLogs } from './AuditLogs';
import { WorkflowEngine } from './WorkflowEngine';
import { MemoryCenter } from './MemoryCenter';
import { DecisionCenter } from './DecisionCenter';
import { RiskCenter } from './RiskCenter';
import { AnalyticsCenter } from './AnalyticsCenter';
import { GraphExplorer } from './GraphExplorer';
import { DigitalTwin } from './DigitalTwin';
import { StrategicCenter } from './StrategicCenter';
import { ResourceCenter } from './ResourceCenter';
import { ForecastCenter } from './ForecastCenter';
import { ExecutiveCommandCenter } from './ExecutiveCenter';
import { GovernanceCenter } from './GovernanceCenter';
import { MarketIntelligence } from './MarketIntelligence';
import { BoardAdvisorCenter } from './BoardAdvisorCenter';
import { OptimizationSimCenter } from './OptimizationSimCenter';

interface DashboardProps {
  user: User;
  onLogout: () => void;
}

type TabType = 'dashboard' | 'tasks' | 'agents' | 'memory' | 'decisions' | 'risks' | 'analytics' | 'graph' | 'twin' | 'strategic' | 'resources' | 'forecast' | 'executive' | 'governance' | 'market' | 'board' | 'optimization' | 'integrations' | 'workflows' | 'audit';

const writeString = (view: DataView, offset: number, string: string) => {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
};

const createDummyAudioBlob = () => {
  const sampleRate = 8000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  
  const buffer = new ArrayBuffer(44);
  const view = new DataView(buffer);
  
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(view, 36, 'data');
  view.setUint32(40, 0, true);
  
  return new Blob([buffer], { type: 'audio/wav' });
};

export const Dashboard: React.FC<DashboardProps> = ({ user, onLogout }) => {
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [convoHistory, setConvoHistory] = useState<Conversation[]>([]);
  const [inputText, setInputText] = useState('');
  
  // Voice Interface States
  const [isRecording, setIsRecording] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [speechTranscript, setSpeechTranscript] = useState('');
  const [recognitionSupported, setRecognitionSupported] = useState(false);
  const [recognitionError, setRecognitionError] = useState<string | null>(null);
  
  // Processing States
  const [loading, setLoading] = useState(false);
  const [currentExecution, setCurrentExecution] = useState<{
    text: string;
    intent: string;
    entities: Record<string, any>;
    task: Task | null;
  } | null>(null);
  const [executionLogs, setExecutionLogs] = useState<any[]>([]);
  
  // Refs for voice recording and visualizer
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<any>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  
  const tasksRef = useRef<Task[]>(tasks);
  const currentExecutionRef = useRef<any>(currentExecution);
  const pollTriggerRef = useRef<boolean>(false); // set to true when a command is submitted

  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  useEffect(() => {
    currentExecutionRef.current = currentExecution;
  }, [currentExecution]);

  // Load Initial Data
  useEffect(() => {
    fetchTasks();
    fetchAgents();
    fetchConversations();
    
    // Check browser speech recognition support
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      setRecognitionSupported(true);
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';
      
      rec.onresult = (event: any) => {
        let interimTranscript = '';
        let finalTranscript = '';
        
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }
        
        const currentText = finalTranscript || interimTranscript;
        setSpeechTranscript(currentText);
        setInputText(currentText);
      };
      
      rec.onerror = (e: any) => {
        console.error('Speech recognition error:', e);
        setRecognitionError(e.error || 'unknown');
      };
      
      recognitionRef.current = rec;
    }
  }, []);

  // Polling loop for active execution details
  useEffect(() => {
    const ACTIVE_STATUSES = ['Planning', 'Assigned', 'Executing', 'Waiting'];
    const TERMINAL_STATUSES = ['Completed', 'Failed', 'Cancelled'];

    let intervalId: any = null;
    let isActivePoll = false; // tracks whether we're in fast-poll mode

    const startFastPoll = () => {
      if (intervalId) clearInterval(intervalId);
      isActivePoll = true;
      intervalId = setInterval(runPoll, 2000);
    };

    const startSlowPoll = () => {
      if (intervalId) clearInterval(intervalId);
      isActivePoll = false;
      intervalId = setInterval(runPoll, 30000); // only refresh every 30s when idle
    };

    const runPoll = async () => {
      const currentTasks = tasksRef.current;
      const currentExec = currentExecutionRef.current;
      const hasActive = currentTasks.some(t => ACTIVE_STATUSES.includes(t.status));
      const hasActiveExec = currentExec?.task && ACTIVE_STATUSES.includes(currentExec.task.status);
      const triggered = pollTriggerRef.current;
      if (triggered) pollTriggerRef.current = false;

      if (hasActive || hasActiveExec || triggered) {
        // Fast mode: there are running tasks
        if (!isActivePoll) startFastPoll();

        await fetchTasks();
        await fetchConversations();

        if (currentExec?.task) {
          try {
            const freshTasks = await api.getTasks();
            const freshTask = freshTasks.find((t: Task) => t.id === currentExec.task?.id);
            if (freshTask) {
              setCurrentExecution(prev => prev ? { ...prev, task: freshTask } : null);
              const logs = await api.getTaskLogs(freshTask.id);
              setExecutionLogs(logs);

              // If task just finished, do one final refresh then slow down
              if (TERMINAL_STATUSES.includes(freshTask.status)) {
                setTimeout(() => startSlowPoll(), 1000);
              }
            }
          } catch (e) {
            console.error("Failed to poll execution details:", e);
          }
        }
      } else if (isActivePoll) {
        // Switch to slow poll — nothing active right now
        startSlowPoll();
      }
    };

    // Start in slow poll mode; will auto-switch to fast when user submits a command
    startSlowPoll();
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, []);


  // Canvas Waveform Animation
  useEffect(() => {
    if (isRecording && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let angle = 0;
      const draw = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = '#06b6d4';
        ctx.lineWidth = 2;
        
        // Draw 3 layers of sine waves
        for (let j = 0; j < 3; j++) {
          ctx.beginPath();
          ctx.strokeStyle = j === 0 ? 'rgba(6, 182, 212, 0.8)' : j === 1 ? 'rgba(99, 102, 241, 0.5)' : 'rgba(16, 185, 129, 0.3)';
          const amplitude = j === 0 ? 25 : j === 1 ? 15 : 8;
          const frequency = j === 0 ? 0.02 : j === 1 ? 0.03 : 0.015;
          const speed = j === 0 ? 0.15 : j === 1 ? 0.08 : 0.04;
          
          for (let x = 0; x < canvas.width; x++) {
            const y = canvas.height / 2 + Math.sin(x * frequency + angle * speed) * amplitude * (0.8 + Math.random() * 0.2);
            if (x === 0) {
              ctx.moveTo(x, y);
            } else {
              ctx.lineTo(x, y);
            }
          }
          ctx.stroke();
        }
        
        angle += 1;
        animationFrameRef.current = requestAnimationFrame(draw);
      };
      draw();
    } else {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    }
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [isRecording]);

  const fetchTasks = async () => {
    try {
      const data = await api.getTasks();
      setTasks(data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchConversations = async () => {
    try {
      const data = await api.getConversations();
      setConvoHistory(data);
    } catch (e) {
      console.error("Failed to load real conversation logs:", e);
    }
  };

  const fetchAgents = async () => {
    try {
      const data = await api.getAgents();
      setAgents(data);
    } catch (e) {
      console.error(e);
    }
  };

  // Text Command Submit
  const handleSendCommand = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim()) return;

    setLoading(true);
    const textToSend = inputText;
    setInputText('');
    setSpeechTranscript('');

    try {
      const response = await api.sendCommand(textToSend);
      setCurrentExecution({
        text: textToSend,
        intent: response.intent.type,
        entities: response.intent.entities,
        task: response.task
      });
      
      if (response.task) {
        const logs = await api.getTaskLogs(response.task.id);
        setExecutionLogs(logs);
      } else {
        setExecutionLogs([]);
      }
      
      await fetchTasks();
      await fetchConversations();
      pollTriggerRef.current = true; // kick the slow poll into fast mode immediately
    } catch (err: any) {
      alert(err.message || 'Failed to send command');
    } finally {
      setLoading(false);
    }
  };

  // Voice Interaction Actions
  const startRecording = async () => {
    setIsRecording(true);
    setSpeechTranscript('');
    setInputText('');
    setRecordedBlob(null);
    setRecognitionError(null);
    audioChunksRef.current = [];

    // Start browser speech recognition if supported
    if (recognitionSupported && recognitionRef.current) {
      try {
        recognitionRef.current.start();
      } catch (e) {
        console.warn('Speech recognition start failed:', e);
        setRecognitionError('Start failed');
      }
      return; // Bypass MediaRecorder to prevent microphone resource locking conflicts
    }

    try {
      // Start microphone recording
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        setRecordedBlob(audioBlob);
        
        // Stop stream tracks
        stream.getTracks().forEach(track => track.stop());

        // Process directly with the newly created blob
        processVoiceCommand(audioBlob);
      };

      mediaRecorder.start();
    } catch (err: any) {
      console.warn('Microphone stream access failed, using browser STT / fallback.', err);
      mediaRecorderRef.current = null;
      setRecognitionError(err.message || 'Access denied');
    }
  };

  const stopRecording = () => {
    setIsRecording(false);
    
    if (recognitionSupported && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        console.warn('Speech recognition stop failed:', e);
      }
      // Since MediaRecorder was bypassed, process immediately with a dummy audio blob to satisfy file upload requirements
      const dummyBlob = createDummyAudioBlob();
      processVoiceCommand(dummyBlob);
      return;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      // If mediaRecorder was not started successfully, process immediately with text transcript
      processVoiceCommand(null);
    }
  };

  const processVoiceCommand = async (blobToUpload?: Blob | null) => {
    const activeBlob = blobToUpload !== undefined ? blobToUpload : recordedBlob;
    let activeTranscript = inputText.trim() || speechTranscript;

    // Only proceed if there is actually some input captured (either audio or transcribed text)
    if (!activeTranscript) {
      const wantSimulate = window.confirm(
        "No speech was detected by your browser. Would you like to run a simulated demo command? (Or click Cancel if you want the server to try transcribing the audio directly)"
      );
      if (wantSimulate) {
        const SIMULATED_TRANSCRIPTS = [
          "Schedule a leadership meeting next Tuesday.",
          "Prepare next week's status report.",
          "Analyze team progress and identify current risks.",
          "Create tasks for the engineering team and notify them.",
          "Schedule a product review meeting next week."
        ];
        activeTranscript = SIMULATED_TRANSCRIPTS[Math.floor(Math.random() * SIMULATED_TRANSCRIPTS.length)];
      } else if (!activeBlob || activeBlob.size <= 100) {
        // No audio blob recorded either, so nothing to process
        setRecordedBlob(null);
        setSpeechTranscript('');
        return; // Do nothing if there was no voice or text input
      }
    }

    setLoading(true);
    try {
      let response;
      if (activeBlob && activeBlob.size > 100) {
        // Submit real audio
        response = await api.uploadVoice(activeBlob, activeTranscript);
      } else if (activeTranscript) {
        // Fallback to text if blob missing but we have recognition text
        response = await api.sendCommand(activeTranscript);
      } else {
        throw new Error("No speech or text command captured.");
      }

      setCurrentExecution({
        text: response.task?.description || activeTranscript || "Voice command processing",
        intent: response.intent.type,
        entities: response.intent.entities,
        task: response.task
      });

      if (response.task) {
        const logs = await api.getTaskLogs(response.task.id);
        setExecutionLogs(logs);
      } else {
        setExecutionLogs([]);
      }

      setInputText('');
      setSpeechTranscript('');
      setRecordedBlob(null);
      await fetchTasks();
      await fetchConversations();
    } catch (e: any) {
      alert(e.message || "Failed to process voice command");
      setRecordedBlob(null);
      setSpeechTranscript('');
    } finally {
      setLoading(false);
    }
  };

  const handleInspectTask = async (task: Task) => {
    setCurrentExecution({
      text: task.description || `Task: ${task.title}`,
      intent: task.title.includes('meeting') ? 'schedule_meeting' : task.title.includes('report') ? 'status_report' : task.title.includes('Risk') ? 'risk_analysis' : 'create_tasks',
      entities: {},
      task: task
    });
    
    try {
      const logs = await api.getTaskLogs(task.id);
      setExecutionLogs(logs);
    } catch (e) {
      console.error("Failed to load logs:", e);
    }
    
    setActiveTab('dashboard');
  };

  // Toggle agent status
  const handleToggleAgent = async (agent: Agent) => {
    const nextStatus = agent.status === 'active' ? 'inactive' : 'active';
    try {
      await api.updateAgentStatus(agent.id, nextStatus);
      fetchAgents();
    } catch (e) {
      console.error(e);
    }
  };

  // Progress interactive step
  const handleToggleStep = async (planId: number, step: PlanStep) => {
    const nextStatus = step.status === 'completed' ? 'pending' : step.status === 'in_progress' ? 'completed' : 'in_progress';
    try {
      await api.updatePlanStep(planId, step.id, nextStatus);
      fetchTasks();
      // If updating the current displayed execution, refresh it
      if (currentExecution?.task?.plans?.[0]?.id === planId) {
        const updatedTasks = await api.getTasks();
        const freshTask = updatedTasks.find((t: Task) => t.id === currentExecution.task?.id);
        if (freshTask) {
          setCurrentExecution(prev => prev ? { ...prev, task: freshTask } : null);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };


  return (
    <div style={layoutStyle}>
      {/* SIDEBAR NAVIGATION */}
      <aside style={sidebarStyle}>
        <div style={logoSectionStyle}>
          <div style={logoContainerStyle}>
            <Sparkles size={20} color="#06b6d4" />
          </div>
          <div>
            <h1 style={logoTitleStyle}>Nexus AI</h1>
            <span style={logoSubtitleStyle}>Enterprise OS</span>
          </div>
        </div>

        <nav style={navLinksStyle}>
          <button 
            onClick={() => setActiveTab('dashboard')} 
            style={{...navButtonStyle, ...(activeTab === 'dashboard' ? activeNavButtonStyle : {})}}
          >
            <LayoutDashboard size={18} />
            <span>Dashboard</span>
          </button>
          
          <button 
            onClick={() => setActiveTab('tasks')} 
            style={{...navButtonStyle, ...(activeTab === 'tasks' ? activeNavButtonStyle : {})}}
          >
            <ListTodo size={18} />
            <span>Tasks & Plans</span>
            {tasks.filter(t => t.status === 'in_progress').length > 0 && (
              <span className="badge badge-cyan" style={{marginLeft: 'auto'}}>{tasks.filter(t => t.status === 'in_progress').length}</span>
            )}
          </button>
          
          <button 
            onClick={() => setActiveTab('agents')} 
            style={{...navButtonStyle, ...(activeTab === 'agents' ? activeNavButtonStyle : {})}}
          >
            <Users size={18} />
            <span>Agent Registry</span>
            <span className="badge badge-indigo" style={{marginLeft: 'auto'}}>{agents.filter(a => a.status === 'active').length}</span>
          </button>
          
          <button 
            onClick={() => setActiveTab('memory')} 
            style={{...navButtonStyle, ...(activeTab === 'memory' ? activeNavButtonStyle : {})}}
          >
            <Brain size={18} />
            <span>Memory Center</span>
          </button>

          <button 
            onClick={() => setActiveTab('decisions')} 
            style={{...navButtonStyle, ...(activeTab === 'decisions' ? activeNavButtonStyle : {})}}
          >
            <Sparkles size={18} />
            <span>Decision Center</span>
          </button>

          <button 
            onClick={() => setActiveTab('risks')} 
            style={{...navButtonStyle, ...(activeTab === 'risks' ? activeNavButtonStyle : {})}}
          >
            <AlertCircle size={18} />
            <span>Risk Center</span>
          </button>

          <button 
            onClick={() => setActiveTab('analytics')} 
            style={{...navButtonStyle, ...(activeTab === 'analytics' ? activeNavButtonStyle : {})}}
          >
            <Activity size={18} />
            <span>Analytics Center</span>
          </button>

          <button 
            onClick={() => setActiveTab('graph')} 
            style={{...navButtonStyle, ...(activeTab === 'graph' ? activeNavButtonStyle : {})}}
          >
            <GitBranch size={18} />
            <span>Graph Explorer</span>
          </button>

          {/* Phase 4 Navigation */}
          <div style={{height: '1px', background: 'var(--border-color)', margin: '8px 0'}} />
          <div style={{fontSize: '9px', fontWeight: '700', color: '#4b5563', textTransform: 'uppercase', letterSpacing: '0.1em', padding: '4px 12px'}}>Phase 4 — Simulation</div>

          <button 
            onClick={() => setActiveTab('twin')} 
            style={{...navButtonStyle, ...(activeTab === 'twin' ? activeNavButtonStyle : {})}}
          >
            <Activity size={18} />
            <span>Digital Twin</span>
          </button>

          <div style={{height: '1px', background: 'var(--border-color)', margin: '8px 0'}} />
          <div style={{fontSize: '9px', fontWeight: '700', color: '#4b5563', textTransform: 'uppercase', letterSpacing: '0.1em', padding: '4px 12px'}}>Phase 4 — Intelligence</div>

          <button onClick={() => setActiveTab('executive')} style={{...navButtonStyle, ...(activeTab === 'executive' ? activeNavButtonStyle : {})}}>
            <Sparkles size={18} color={activeTab === 'executive' ? '#f59e0b' : undefined} />
            <span>Executive Center</span>
          </button>

          <button onClick={() => setActiveTab('strategic')} style={{...navButtonStyle, ...(activeTab === 'strategic' ? activeNavButtonStyle : {})}}>
            <Brain size={18} color={activeTab === 'strategic' ? '#8b5cf6' : undefined} />
            <span>Strategic Advisor</span>
          </button>

          <button onClick={() => setActiveTab('resources')} style={{...navButtonStyle, ...(activeTab === 'resources' ? activeNavButtonStyle : {})}}>
            <Users size={18} color={activeTab === 'resources' ? '#06b6d4' : undefined} />
            <span>Resource Optimizer</span>
          </button>

          <button onClick={() => setActiveTab('forecast')} style={{...navButtonStyle, ...(activeTab === 'forecast' ? activeNavButtonStyle : {})}}>
            <Activity size={18} color={activeTab === 'forecast' ? '#10b981' : undefined} />
            <span>Forecast Center</span>
          </button>

          <div style={{height: '1px', background: 'var(--border-color)', margin: '8px 0'}} />
          <div style={{fontSize: '9px', fontWeight: '700', color: '#4b5563', textTransform: 'uppercase', letterSpacing: '0.1em', padding: '4px 12px'}}>Phase 5 — Governance & Board</div>

          <button onClick={() => setActiveTab('governance')} style={{...navButtonStyle, ...(activeTab === 'governance' ? activeNavButtonStyle : {})}}>
            <Database size={18} color={activeTab === 'governance' ? '#10b981' : undefined} />
            <span>Governance</span>
          </button>

          <button onClick={() => setActiveTab('market')} style={{...navButtonStyle, ...(activeTab === 'market' ? activeNavButtonStyle : {})}}>
            <Link2 size={18} color={activeTab === 'market' ? '#06b6d4' : undefined} />
            <span>Market Intelligence</span>
          </button>

          <button onClick={() => setActiveTab('board')} style={{...navButtonStyle, ...(activeTab === 'board' ? activeNavButtonStyle : {})}}>
            <Sparkles size={18} color={activeTab === 'board' ? '#f59e0b' : undefined} />
            <span>AI Board Advisor</span>
          </button>

          <button onClick={() => setActiveTab('optimization')} style={{...navButtonStyle, ...(activeTab === 'optimization' ? activeNavButtonStyle : {})}}>
            <GitBranch size={18} color={activeTab === 'optimization' ? '#8b5cf6' : undefined} />
            <span>Sim & Optimize</span>
          </button>

          {/* Phase 2 Navigation */}
          <div style={{height: '1px', background: 'var(--border-color)', margin: '8px 0'}} />
          <div style={{fontSize: '9px', fontWeight: '700', color: '#4b5563', textTransform: 'uppercase', letterSpacing: '0.1em', padding: '4px 12px'}}>Phase 2 — Execution</div>

          <button 
            onClick={() => setActiveTab('integrations')} 
            style={{...navButtonStyle, ...(activeTab === 'integrations' ? activeNavButtonStyle : {})}}
          >
            <Link2 size={18} />
            <span>Integrations</span>
          </button>

          <button 
            onClick={() => setActiveTab('workflows')} 
            style={{...navButtonStyle, ...(activeTab === 'workflows' ? activeNavButtonStyle : {})}}
          >
            <GitBranch size={18} />
            <span>Workflows</span>
          </button>

          <button 
            onClick={() => setActiveTab('audit')} 
            style={{...navButtonStyle, ...(activeTab === 'audit' ? activeNavButtonStyle : {})}}
          >
            <FileText size={18} />
            <span>Audit Logs</span>
          </button>
        </nav>

        <div style={sidebarFooterStyle}>
          <div style={userCardStyle}>
            <div style={avatarStyle}>
              <UserCheck size={18} color="#10b981" />
            </div>
            <div style={userInfoStyle}>
              <div style={userNameStyle}>{user.name}</div>
              <div style={userRoleStyle}>{user.role}</div>
            </div>
          </div>
          <button onClick={onLogout} style={logoutButtonStyle}>
            <LogOut size={16} />
            <span>Exit Console</span>
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT DISPLAY */}
      <main style={mainContentStyle}>
        {activeTab === 'dashboard' && (
          <div style={dashboardGridStyle}>
            {/* Left Column: Voice Console & Interactive Planning Flow */}
            <div style={leftColumnStyle}>
              
              {/* VOICE / TEXT CONTROLLERS */}
              <div className="glass-panel" style={panelStyle}>
                <div style={panelHeaderStyle}>
                  <Sparkles size={16} color="#06b6d4" />
                  <h2 style={panelTitleStyle}>Command Controller</h2>
                </div>
                
                <div style={controllerContentStyle}>
                  <p style={{fontSize: '14px', color: '#9ca3af'}}>
                    Press the microphone button and speak a command or type below to delegate to the Chief of Staff.
                  </p>

                  <div style={voiceWrapperStyle}>
                    <div style={voiceVisualizerContainerStyle}>
                      <canvas 
                        ref={canvasRef} 
                        width={300} 
                        height={80} 
                        style={{
                          width: '100%', 
                          height: '80px', 
                          display: isRecording ? 'block' : 'none',
                          borderRadius: '8px',
                          background: 'rgba(255,255,255,0.02)'
                        }}
                      />
                      {!isRecording && (
                        <div style={staticVisualizerStyle}>
                          <div style={visualizerBarActiveStyle}></div>
                          <div style={visualizerBarActiveStyle}></div>
                          <div style={visualizerBarInactiveStyle}></div>
                          <div style={visualizerBarInactiveStyle}></div>
                          <div style={visualizerBarInactiveStyle}></div>
                        </div>
                      )}
                    </div>

                    <div style={voiceControlsStyle}>
                      <button 
                        onClick={isRecording ? stopRecording : startRecording} 
                        className={isRecording ? 'btn-secondary mic-recording' : 'btn-primary'}
                        style={micButtonStyle}
                      >
                        {isRecording ? <MicOff size={24} /> : <Mic size={24} />}
                      </button>
                      <div style={voiceStatusTextStyle}>
                        {isRecording ? (
                          <span style={{color: '#f43f5e', fontWeight: '600'}}>Listening... Speak command</span>
                        ) : recognitionError ? (
                          <span style={{color: '#f43f5e', fontWeight: '500'}}>
                            Mic Error: {recognitionError === 'not-allowed' ? 'Permission denied' : recognitionError} (Please check browser mic settings)
                          </span>
                        ) : (
                          <span>Mic: Connected (Click to speak)</span>
                        )}
                        {speechTranscript && (
                          <div style={speechTranscriptStyle}>"{speechTranscript}"</div>
                        )}
                      </div>
                    </div>
                  </div>

                  <form onSubmit={handleSendCommand} style={textConsoleStyle}>
                    <input 
                      type="text"
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      placeholder="e.g. Schedule a product review meeting next week..."
                      className="glass-input"
                      style={{flex: 1}}
                    />
                    <button type="submit" disabled={loading} className="btn-primary" style={{padding: '12px'}}>
                      {loading ? <Clock size={18} className="animate-spin" /> : <Send size={18} />}
                    </button>
                  </form>

                  <div style={suggestionSectionStyle}>
                    <span style={{fontSize: '12px', fontWeight: '600', color: '#6b7280'}}>SUGGESTED DELEGATIONS:</span>
                    <div style={suggestionButtonsContainerStyle}>
                      <button 
                        onClick={() => setInputText("Schedule a leadership meeting next Tuesday.")} 
                        style={suggestionButtonStyle}
                      >
                        Schedule leadership meeting
                      </button>
                      <button 
                        onClick={() => setInputText("Prepare next week's status report.")} 
                        style={suggestionButtonStyle}
                      >
                        Prepare status report
                      </button>
                      <button 
                        onClick={() => setInputText("Analyze team progress and identify current risks.")} 
                        style={suggestionButtonStyle}
                      >
                        Analyze team progress risks
                      </button>
                      <button 
                        onClick={() => setInputText("Create tasks for the engineering team and notify stakeholders.")} 
                        style={suggestionButtonStyle}
                      >
                        Create engineering tasks
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* CURRENT ORCHESTRATION PIPELINE MONITOR */}
              {currentExecution && (
                <div className="glass-panel animate-slide-up" style={{...panelStyle, borderLeft: '3px solid #06b6d4'}}>
                  <div style={panelHeaderStyle}>
                    <Sparkles size={16} color="#06b6d4" />
                    <h2 style={panelTitleStyle}>Active Execution Plan</h2>
                    <span className="badge badge-cyan" style={{marginLeft: 'auto'}}>{currentExecution.intent}</span>
                  </div>

                  <div style={executionContentStyle}>
                    <div style={executionCommandHeaderStyle}>
                      <span style={executionLabelStyle}>Trigger command:</span>
                      <p style={executionCommandStyle}>"{currentExecution.text}"</p>
                    </div>

                    {currentExecution.task && (
                      <div style={executionGraphContainerStyle}>
                        <div style={{...graphHeaderStyle, display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'stretch'}}>
                          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                            <span style={executionLabelStyle}>Execution Path:</span>
                            <div style={{display: 'flex', gap: '8px', alignItems: 'center'}}>
                              <span style={{fontSize: '12px', color: '#9ca3af'}}>
                                Task ID: #{currentExecution.task.id}
                              </span>
                              <span className={`badge ${
                                currentExecution.task.status === 'Planning' ? 'badge-cyan' :
                                currentExecution.task.status === 'Assigned' ? 'badge-indigo' :
                                currentExecution.task.status === 'Executing' ? 'badge-purple animate-pulse' :
                                currentExecution.task.status === 'Waiting' ? 'badge-amber' :
                                currentExecution.task.status === 'Completed' ? 'badge-emerald' :
                                currentExecution.task.status === 'Failed' ? 'badge-rose' : 'badge-cyan'
                              }`}>
                                {currentExecution.task.status}
                              </span>
                            </div>
                          </div>

                          {/* Confidence Score & Routing Reasoning */}
                          <div style={{display: 'flex', flexDirection: 'column', gap: '6px', backgroundColor: 'rgba(255,255,255,0.03)', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-color)'}}>
                            <div style={{display: 'flex', justifyContent: 'space-between', fontSize: '12px'}}>
                              <span style={{color: '#9ca3af', fontWeight: '500'}}>Routing Confidence:</span>
                              <span style={{color: currentExecution.task.confidence_score && currentExecution.task.confidence_score >= 90 ? '#10b981' : '#f59e0b', fontWeight: '700'}}>
                                {currentExecution.task.confidence_score || 100}%
                              </span>
                            </div>
                            {currentExecution.task.routing_reason && (
                              <div style={{fontSize: '11px', color: '#9ca3af', fontStyle: 'italic'}}>
                                <strong>Route Decision:</strong> {currentExecution.task.routing_reason}
                              </div>
                            )}
                          </div>

                          {/* Progress Percentage Bar */}
                          <div style={{display: 'flex', flexDirection: 'column', gap: '4px'}}>
                            <div style={{display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#9ca3af'}}>
                              <span>Orchestration Progress:</span>
                              <span>{currentExecution.task.progress_percentage || 0}%</span>
                            </div>
                            <div style={{ width: '100%', height: '6px', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: '3px', overflow: 'hidden' }}>
                              <div style={{ 
                                width: `${currentExecution.task.progress_percentage || 0}%`, 
                                height: '100%', 
                                backgroundColor: currentExecution.task.status === 'Completed' ? '#10b981' : currentExecution.task.status === 'Failed' ? '#f43f5e' : '#06b6d4', 
                                transition: 'width 0.5s ease' 
                              }}></div>
                            </div>
                          </div>
                        </div>

                        {currentExecution.task.plans && currentExecution.task.plans.length > 0 ? (
                          <div style={stepListStyle}>
                            <h4 style={planTitleLabelStyle}>{currentExecution.task.plans[0].title}</h4>
                            <div style={stepsTimelineStyle}>
                              {currentExecution.task.plans[0].steps.map((step) => (
                                <div key={step.id} style={stepItemStyle}>
                                  <button 
                                    onClick={() => handleToggleStep(currentExecution.task!.plans[0].id, step)}
                                    style={stepCheckboxStyle}
                                  >
                                    {step.status === 'completed' ? (
                                      <CheckCircle2 size={18} color="#10b981" />
                                    ) : step.status === 'in_progress' ? (
                                      <Clock size={18} color="#06b6d4" className="animate-pulse" />
                                    ) : (
                                      <Circle size={18} color="#4b5563" />
                                    )}
                                  </button>

                                  <div style={stepDetailStyle}>
                                    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                                      <span style={{
                                        fontSize: '13px', 
                                        fontWeight: '500',
                                        textDecoration: step.status === 'completed' ? 'line-through' : 'none',
                                        color: step.status === 'completed' ? '#6b7280' : '#f3f4f6'
                                      }}>
                                        {step.description}
                                      </span>
                                      <span className={`badge ${
                                        step.agent.includes('Calendar') ? 'badge-cyan' : 
                                        step.agent.includes('Meeting') ? 'badge-indigo' : 
                                        step.agent.includes('Analytics') ? 'badge-emerald' : 
                                        step.agent.includes('Email') ? 'badge-rose' : 'badge-amber'
                                      }`} style={{fontSize: '10px'}}>
                                        {step.agent}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>

                            {/* Execution Log Stream Monitor */}
                            {executionLogs.length > 0 && (
                              <div style={{ marginTop: '16px', background: 'rgba(0,0,0,0.25)', padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                                <div style={{display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px'}}>
                                  <Database size={14} color="#06b6d4" />
                                  <h4 style={{ fontSize: '11px', fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                    Execution Log Stream
                                  </h4>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '160px', overflowY: 'auto', fontSize: '11px', fontFamily: 'monospace', paddingRight: '4px' }}>
                                  {executionLogs.map(log => (
                                    <div key={log.id} style={{ display: 'flex', gap: '8px', color: '#d1d5db', lineHeight: '1.4' }}>
                                      <span style={{ color: '#6b7280' }}>
                                        {new Date(log.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', second:'2-digit'})}
                                      </span>
                                      <span className={`badge ${
                                        log.event_type === 'intent_identified' ? 'badge-cyan' :
                                        log.event_type === 'task_planned' ? 'badge-indigo' :
                                        log.event_type === 'agent_selected' ? 'badge-purple' :
                                        log.event_type === 'task_completed' ? 'badge-emerald' :
                                        log.event_type === 'task_failed' ? 'badge-rose' : 'badge-amber'
                                      }`} style={{fontSize: '8px', padding: '1px 4px', height: 'fit-content'}}>
                                        {log.event_type.replace('_', ' ')}
                                      </span>
                                      <span>{log.message}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            <p style={{fontSize: '11px', color: '#6b7280', marginTop: '10px'}}>
                              💡 Tip: Click checks to transition step statuses manually, or let the execution simulator resolve it automatically.
                            </p>
                          </div>
                        ) : (
                          <div style={noPlanStyle}>No plan steps found. Orchestrator processing...</div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: Active Agents Monitor & Context Memory Timeline */}
            <div style={rightColumnStyle}>
              {/* ACTIVE AGENTS */}
              <div className="glass-panel" style={panelStyle}>
                <div style={panelHeaderStyle}>
                  <Users size={16} color="#6366f1" />
                  <h2 style={panelTitleStyle}>Core Agents Registry</h2>
                  <button onClick={() => setActiveTab('agents')} style={viewAllLinkStyle}>
                    Registry <ArrowRight size={14} />
                  </button>
                </div>

                <div style={agentListGridStyle}>
                  {agents.slice(0, 4).map(agent => (
                    <div key={agent.id} style={agentRowStyle}>
                      <div>
                        <div style={agentRowNameStyle}>{agent.name}</div>
                        <div style={agentRowDescStyle}>{agent.description.slice(0, 60)}...</div>
                        <div style={{display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px'}}>
                          <span style={{
                            width: '6px', 
                            height: '6px', 
                            borderRadius: '50%', 
                            backgroundColor: agent.health_state === 'healthy' ? '#10b981' : agent.health_state === 'degraded' ? '#f59e0b' : '#f43f5e'
                          }}></span>
                          <span style={{fontSize: '10px', color: '#6b7280'}}>
                            v{agent.version || '1.0.0'} • {agent.health_state || 'healthy'}
                          </span>
                        </div>
                      </div>
                      <button 
                        onClick={() => handleToggleAgent(agent)} 
                        style={agentStatusToggleButtonStyle}
                      >
                        {agent.status === 'active' ? (
                          <CheckCircle2 size={18} color="#10b981" />
                        ) : (
                          <AlertCircle size={18} color="#4b5563" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* TIMELINE MEMORY */}
              <div className="glass-panel" style={panelStyle}>
                <div style={panelHeaderStyle}>
                  <Brain size={16} color="#10b981" />
                  <h2 style={panelTitleStyle}>Organizational Memory Log</h2>
                </div>

                <div style={timelineContainerStyle}>
                  {convoHistory.length === 0 ? (
                    <div style={noPlanStyle}>Memory buffer empty. Awaiting interactions...</div>
                  ) : (
                    convoHistory.map(convo => (
                      <div key={convo.id} style={timelineItemStyle}>
                        <div style={timelineDotContainerStyle}>
                          <div style={{
                            ...timelineDotStyle, 
                            backgroundColor: convo.sender === 'user' ? '#6366f1' : '#10b981'
                          }}></div>
                          <div style={timelineLineStyle}></div>
                        </div>
                        <div style={timelineContentStyle}>
                          <div style={timelineHeaderStyle}>
                            <span style={{fontWeight: '600', fontSize: '11px', textTransform: 'uppercase', color: convo.sender === 'user' ? '#818cf8' : '#34d399'}}>
                              {convo.sender === 'user' ? 'User Instruction' : 'Chief Log'}
                            </span>
                            <span style={{fontSize: '10px', color: '#6b7280'}}>
                              {new Date(convo.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                            </span>
                          </div>
                          <p style={{fontSize: '12px', color: '#d1d5db', marginTop: '4px'}}>{convo.text}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: TASKS & PLANS VIEW */}
        {activeTab === 'tasks' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px', display: 'flex', flexDirection: 'column', gap: '24px'}}>
            <div>
              <h2 style={{fontSize: '24px', fontWeight: '700'}}>Tasks & Execution Plans Console</h2>
              <p style={{fontSize: '14px', color: '#9ca3af', marginTop: '4px'}}>Monitor, test, and control active agent orchestrations.</p>
            </div>

            {tasks.length === 0 ? (
              <div style={noTasksBoxStyle}>
                <ListTodo size={40} color="#4b5563" />
                <p style={{fontSize: '14px', color: '#9ca3af', marginTop: '12px'}}>No active tasks found in the database layer.</p>
              </div>
            ) : (
              <div style={{display: 'flex', flexDirection: 'column', gap: '16px'}}>
                {tasks.map(task => (
                  <div key={task.id} style={taskCardStyle}>
                    <div style={taskCardHeaderStyle}>
                      <div>
                        <span className={`badge ${
                          task.priority === 'high' ? 'badge-rose' : task.priority === 'medium' ? 'badge-amber' : 'badge-cyan'
                        }`} style={{marginBottom: '6px'}}>
                          {task.priority} priority
                        </span>
                        <h3 style={{fontSize: '18px', fontWeight: '700'}}>{task.title}</h3>
                        <p style={{fontSize: '13px', color: '#9ca3af', marginTop: '4px'}}>{task.description}</p>
                        
                        {/* Progress Bar */}
                        <div style={{display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '8px', maxWidth: '280px'}}>
                          <div style={{display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#9ca3af'}}>
                            <span>Progress:</span>
                            <span>{task.progress_percentage || 0}%</span>
                          </div>
                          <div style={{ width: '100%', height: '4px', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: '2px', overflow: 'hidden' }}>
                            <div style={{ 
                              width: `${task.progress_percentage || 0}%`, 
                              height: '100%', 
                              backgroundColor: task.status === 'Completed' ? '#10b981' : task.status === 'Failed' ? '#f43f5e' : '#06b6d4', 
                              transition: 'width 0.5s ease' 
                            }}></div>
                          </div>
                        </div>
                      </div>

                      <div style={{textAlign: 'right', display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-end'}}>
                        <span className={`badge ${
                          task.status === 'Planning' ? 'badge-cyan' :
                          task.status === 'Assigned' ? 'badge-indigo' :
                          task.status === 'Executing' ? 'badge-purple animate-pulse' :
                          task.status === 'Waiting' ? 'badge-amber' :
                          task.status === 'Completed' ? 'badge-emerald' :
                          task.status === 'Failed' ? 'badge-rose' : 'badge-cyan'
                        }`}>
                          {task.status}
                        </span>
                        <span className="badge badge-indigo" style={{fontSize: '10px'}}>
                          Assigned: {task.assigned_agent}
                        </span>
                      </div>
                    </div>

                    {/* Confidence score & routing explanation */}
                    <div style={{display: 'flex', gap: '8px', alignItems: 'center', marginTop: '10px', flexWrap: 'wrap'}}>
                      <span className="badge badge-indigo" style={{fontSize: '10px'}}>Confidence: {task.confidence_score || 100}%</span>
                      {task.routing_reason && (
                        <span style={{fontSize: '11px', color: '#9ca3af', fontStyle: 'italic'}}>
                          Reason: {task.routing_reason}
                        </span>
                      )}
                    </div>

                    {task.completed_at && (
                      <div style={{fontSize: '11px', color: '#6b7280', marginTop: '6px'}}>
                        Completed at: {new Date(task.completed_at).toLocaleString()}
                      </div>
                    )}

                    <div style={{marginTop: '10px'}}>
                      <button 
                        onClick={() => handleInspectTask(task)}
                        className="btn-secondary" 
                        style={{fontSize: '12px', padding: '6px 12px', borderRadius: '8px'}}
                      >
                        <Sparkles size={12} color="#06b6d4" /> Inspect Pipeline
                      </button>
                    </div>

                    {task.plans && task.plans.length > 0 && (
                      <div style={taskPlanSectionStyle}>
                        <h4 style={{fontSize: '13px', fontWeight: '700', color: '#6366f1', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px'}}>
                          Decomposed Workflow Plan
                        </h4>
                        <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
                          {task.plans[0].steps.map(step => (
                            <div key={step.id} style={taskPlanStepItemStyle}>
                              <button 
                                onClick={() => handleToggleStep(task.plans[0].id, step)}
                                style={{background: 'none', border: 'none', cursor: 'pointer', display: 'inline-flex'}}
                              >
                                {step.status === 'completed' ? (
                                  <CheckCircle2 size={16} color="#10b981" />
                                ) : step.status === 'in_progress' ? (
                                  <Clock size={16} color="#06b6d4" className="animate-pulse" />
                                ) : (
                                  <Circle size={16} color="#4b5563" />
                                )}
                              </button>
                              <span style={{
                                fontSize: '13px',
                                textDecoration: step.status === 'completed' ? 'line-through' : 'none',
                                color: step.status === 'completed' ? '#6b7280' : '#d1d5db'
                              }}>
                                {step.description}
                              </span>
                              <span className="badge badge-cyan" style={{marginLeft: 'auto', fontSize: '9px'}}>
                                {step.agent}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: AGENT REGISTRY VIEW */}
        {activeTab === 'agents' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px', display: 'flex', flexDirection: 'column', gap: '24px'}}>
            <div>
              <h2 style={{fontSize: '24px', fontWeight: '700'}}>Enterprise Agent Registry</h2>
              <p style={{fontSize: '14px', color: '#9ca3af', marginTop: '4px'}}>Enable, audit, and configure specialized organizational agents.</p>
            </div>

            <div style={registryGridStyle}>
              {agents.map(agent => (
                <div key={agent.id} style={{
                  ...registryCardStyle, 
                  opacity: agent.status === 'active' ? 1 : 0.6
                }}>
                  <div style={registryCardHeaderStyle}>
                    <div style={{display: 'flex', flexDirection: 'column', gap: '4px'}}>
                      <h3 style={{fontSize: '18px', fontWeight: '700', color: agent.status === 'active' ? '#06b6d4' : '#9ca3af'}}>
                        {agent.name}
                      </h3>
                      <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                        <span className="badge badge-indigo" style={{fontSize: '9px', padding: '2px 6px'}}>v{agent.version || '1.0.0'}</span>
                        <span className={`badge ${
                          agent.health_state === 'healthy' ? 'badge-emerald' : 
                          agent.health_state === 'degraded' ? 'badge-amber' : 'badge-rose'
                        }`} style={{fontSize: '9px', padding: '2px 6px'}}>
                          {agent.health_state || 'healthy'}
                        </span>
                      </div>
                    </div>
                    <button 
                      onClick={() => handleToggleAgent(agent)} 
                      style={toggleButtonStyle}
                    >
                      {agent.status === 'active' ? (
                        <ToggleRight size={28} color="#06b6d4" />
                      ) : (
                        <ToggleLeft size={28} color="#4b5563" />
                      )}
                    </button>
                  </div>

                  <p style={{fontSize: '13px', color: '#d1d5db', marginTop: '10px'}}>{agent.description}</p>

                  <div style={{marginTop: '12px'}}>
                    <div style={registryLabelStyle}>Capabilities:</div>
                    <div style={{display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px'}}>
                      {agent.capabilities.map((cap, i) => (
                        <span key={i} className="badge badge-indigo" style={{fontSize: '10px'}}>{cap}</span>
                      ))}
                    </div>
                  </div>

                  <div style={{display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px', fontSize: '12px', borderTop: '1px solid var(--border-color)', paddingTop: '12px'}}>
                    <div>
                      <strong style={{color: '#6b7280'}}>Input Requirements:</strong> <span style={{color: '#9ca3af'}}>{agent.input_requirements}</span>
                    </div>
                    <div>
                      <strong style={{color: '#6b7280'}}>Output format:</strong> <span style={{color: '#9ca3af'}}>{agent.output_format}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: ORGANIZATIONAL MEMORY CENTER */}
        {activeTab === 'memory' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px'}}>
            <MemoryCenter />
          </div>
        )}

        {/* TAB 5: DECISION INTELLIGENCE CENTER */}
        {activeTab === 'decisions' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px'}}>
            <DecisionCenter />
          </div>
        )}

        {/* TAB 6: RISK INTELLIGENCE CENTER */}
        {activeTab === 'risks' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px'}}>
            <RiskCenter />
          </div>
        )}

        {/* TAB 7: ANALYTICS CENTER */}
        {activeTab === 'analytics' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px'}}>
            <AnalyticsCenter />
          </div>
        )}

        {/* TAB 8: KNOWLEDGE GRAPH EXPLORER */}
        {activeTab === 'graph' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px'}}>
            <GraphExplorer />
          </div>
        )}

        {/* PHASE 4 TAB: DIGITAL TWIN */}
        {activeTab === 'twin' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px', border: '1px solid rgba(139, 92, 246, 0.3)'}}>
            <DigitalTwin />
          </div>
        )}

        {/* PHASE 4 TAB: EXECUTIVE COMMAND CENTER */}
        {activeTab === 'executive' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px', border: '1px solid rgba(245, 158, 11, 0.3)'}}>
            <ExecutiveCommandCenter />
          </div>
        )}

        {/* PHASE 4 TAB: STRATEGIC INTELLIGENCE */}
        {activeTab === 'strategic' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px', border: '1px solid rgba(139, 92, 246, 0.3)'}}>
            <StrategicCenter />
          </div>
        )}

        {/* PHASE 4 TAB: RESOURCE OPTIMIZATION */}
        {activeTab === 'resources' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px', border: '1px solid rgba(6, 182, 212, 0.3)'}}>
            <ResourceCenter />
          </div>
        )}

        {/* PHASE 4 TAB: FORECAST CENTER */}
        {activeTab === 'forecast' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px', border: '1px solid rgba(16, 185, 129, 0.3)'}}>
            <ForecastCenter />
          </div>
        )}

        {/* PHASE 5 TAB: AUTONOMOUS GOVERNANCE */}
        {activeTab === 'governance' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px', border: '1px solid rgba(16, 185, 129, 0.3)'}}>
            <GovernanceCenter />
          </div>
        )}

        {/* PHASE 5 TAB: MARKET INTELLIGENCE */}
        {activeTab === 'market' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px', border: '1px solid rgba(6, 182, 212, 0.3)'}}>
            <MarketIntelligence />
          </div>
        )}

        {/* PHASE 5 TAB: AI BOARD ADVISOR */}
        {activeTab === 'board' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px', border: '1px solid rgba(245, 158, 11, 0.3)'}}>
            <BoardAdvisorCenter />
          </div>
        )}

        {/* PHASE 5 TAB: SIMULATION & OPTIMIZATION */}
        {activeTab === 'optimization' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px', border: '1px solid rgba(139, 92, 246, 0.3)'}}>
            <OptimizationSimCenter />
          </div>
        )}

        {/* PHASE 2 TAB: INTEGRATIONS HUB */}
        {activeTab === 'integrations' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px'}}>
            <IntegrationsHub />
          </div>
        )}

        {/* PHASE 2 TAB: WORKFLOW ENGINE */}
        {activeTab === 'workflows' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px'}}>
            <WorkflowEngine />
          </div>
        )}

        {/* PHASE 2 TAB: AUDIT LOGS */}
        {activeTab === 'audit' && (
          <div className="glass-panel animate-slide-up" style={{padding: '30px'}}>
            <AuditLogs />
          </div>
        )}
      </main>
    </div>
  );
};

// Styling Variables
const layoutStyle: React.CSSProperties = {
  display: 'flex',
  minHeight: '100vh',
  width: '100vw',
  backgroundColor: '#0a0c10',
};

const sidebarStyle: React.CSSProperties = {
  width: '260px',
  backgroundColor: '#0c0f17',
  borderRight: '1px solid var(--border-color)',
  display: 'flex',
  flexDirection: 'column',
  padding: '24px 16px',
};

const logoSectionStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
  marginBottom: '32px',
  paddingLeft: '8px',
};

const logoContainerStyle: React.CSSProperties = {
  background: 'rgba(6, 182, 212, 0.1)',
  border: '1px solid rgba(6, 182, 212, 0.2)',
  padding: '10px',
  borderRadius: '12px',
  display: 'inline-flex',
};

const logoTitleStyle: React.CSSProperties = {
  fontSize: '18px',
  fontWeight: '800',
  letterSpacing: '-0.025em',
  color: '#f3f4f6',
};

const logoSubtitleStyle: React.CSSProperties = {
  fontSize: '11px',
  color: '#6b7280',
  fontWeight: '600',
  textTransform: 'uppercase',
};

const navLinksStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
  flex: 1,
};

const navButtonStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
  padding: '12px',
  borderRadius: '12px',
  border: 'none',
  background: 'none',
  color: '#9ca3af',
  fontFamily: 'inherit',
  fontSize: '14px',
  fontWeight: '500',
  cursor: 'pointer',
  textAlign: 'left',
  transition: 'all 0.2s ease',
};

const activeNavButtonStyle: React.CSSProperties = {
  background: 'rgba(255, 255, 255, 0.05)',
  color: '#06b6d4',
  fontWeight: '600',
};

const sidebarFooterStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
  marginTop: 'auto',
  borderTop: '1px solid var(--border-color)',
  paddingTop: '16px',
};

const userCardStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  padding: '8px',
};

const avatarStyle: React.CSSProperties = {
  width: '36px',
  height: '36px',
  borderRadius: '10px',
  background: 'rgba(16, 185, 129, 0.1)',
  border: '1px solid rgba(16, 185, 129, 0.2)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const userInfoStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
};

const userNameStyle: React.CSSProperties = {
  fontSize: '13px',
  fontWeight: '600',
  color: '#f3f4f6',
};

const userRoleStyle: React.CSSProperties = {
  fontSize: '11px',
  color: '#6b7280',
  textTransform: 'capitalize',
};

const logoutButtonStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
  padding: '10px',
  borderRadius: '10px',
  border: '1px solid var(--border-color)',
  background: 'rgba(255, 255, 255, 0.02)',
  color: '#6b7280',
  fontSize: '12px',
  fontWeight: '600',
  cursor: 'pointer',
  transition: 'all 0.2s ease',
};

const mainContentStyle: React.CSSProperties = {
  flex: 1,
  padding: '36px',
  overflowY: 'auto',
  height: '100vh',
};

const dashboardGridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1.2fr 0.8fr',
  gap: '30px',
  alignItems: 'start',
};

const leftColumnStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '30px',
};

const rightColumnStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '30px',
};

const panelStyle: React.CSSProperties = {
  padding: '24px',
  display: 'flex',
  flexDirection: 'column',
  gap: '20px',
};

const panelHeaderStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  borderBottom: '1px solid var(--border-color)',
  paddingBottom: '14px',
};

const panelTitleStyle: React.CSSProperties = {
  fontSize: '16px',
  fontWeight: '700',
  color: '#f3f4f6',
  letterSpacing: '-0.01em',
};

const controllerContentStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '20px',
};

const voiceWrapperStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
  padding: '16px',
  background: 'rgba(255, 255, 255, 0.02)',
  border: '1px solid var(--border-color)',
  borderRadius: '12px',
};

const voiceVisualizerContainerStyle: React.CSSProperties = {
  width: '100%',
  minHeight: '80px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const staticVisualizerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  height: '24px',
};

const visualizerBarActiveStyle: React.CSSProperties = {
  width: '3px',
  height: '20px',
  backgroundColor: '#06b6d4',
  borderRadius: '99px',
};

const visualizerBarInactiveStyle: React.CSSProperties = {
  width: '3px',
  height: '8px',
  backgroundColor: '#4b5563',
  borderRadius: '99px',
};

const voiceControlsStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '16px',
};

const micButtonStyle: React.CSSProperties = {
  width: '56px',
  height: '56px',
  borderRadius: '99px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const voiceStatusTextStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
  fontSize: '13px',
  color: '#9ca3af',
  flex: 1,
};

const speechTranscriptStyle: React.CSSProperties = {
  fontSize: '12px',
  fontStyle: 'italic',
  color: '#06b6d4',
  marginTop: '2px',
};

const textConsoleStyle: React.CSSProperties = {
  display: 'flex',
  gap: '12px',
};

const suggestionSectionStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
};

const suggestionButtonsContainerStyle: React.CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '8px',
};

const suggestionButtonStyle: React.CSSProperties = {
  background: 'rgba(255, 255, 255, 0.03)',
  border: '1px solid var(--border-color)',
  borderRadius: '8px',
  padding: '6px 12px',
  fontSize: '11px',
  color: '#9ca3af',
  cursor: 'pointer',
  transition: 'all 0.2s ease',
};

const executionContentStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
};

const executionCommandHeaderStyle: React.CSSProperties = {
  background: 'rgba(255, 255, 255, 0.02)',
  padding: '12px 16px',
  borderRadius: '10px',
  border: '1px solid var(--border-color)',
};

const executionLabelStyle: React.CSSProperties = {
  fontSize: '11px',
  fontWeight: '700',
  color: '#6b7280',
  textTransform: 'uppercase',
  display: 'block',
  marginBottom: '4px',
};

const executionCommandStyle: React.CSSProperties = {
  fontSize: '13px',
  fontWeight: '500',
  color: '#06b6d4',
};

const executionGraphContainerStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
};

const graphHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

const planTitleLabelStyle: React.CSSProperties = {
  fontSize: '14px',
  fontWeight: '700',
  color: '#f3f4f6',
  marginBottom: '10px',
};

const stepListStyle: React.CSSProperties = {
  background: 'rgba(10, 12, 16, 0.3)',
  border: '1px solid var(--border-color)',
  borderRadius: '12px',
  padding: '16px',
};

const stepsTimelineStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
};

const stepItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
};

const stepCheckboxStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  display: 'inline-flex',
  padding: 0,
};

const stepDetailStyle: React.CSSProperties = {
  flex: 1,
};

const noPlanStyle: React.CSSProperties = {
  fontSize: '13px',
  color: '#6b7280',
  textAlign: 'center',
  padding: '12px',
};

const viewAllLinkStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: '#6366f1',
  fontSize: '12px',
  fontWeight: '600',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
};

const agentListGridStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
};

const agentRowStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  background: 'rgba(255, 255, 255, 0.02)',
  padding: '12px 16px',
  borderRadius: '10px',
  border: '1px solid var(--border-color)',
};

const agentRowNameStyle: React.CSSProperties = {
  fontSize: '13px',
  fontWeight: '700',
  color: '#f3f4f6',
};

const agentRowDescStyle: React.CSSProperties = {
  fontSize: '11px',
  color: '#9ca3af',
  marginTop: '2px',
};

const agentStatusToggleButtonStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
};

const timelineContainerStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  position: 'relative',
};

const timelineItemStyle: React.CSSProperties = {
  display: 'flex',
  gap: '16px',
  position: 'relative',
};

const timelineDotContainerStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
};

const timelineDotStyle: React.CSSProperties = {
  width: '10px',
  height: '10px',
  borderRadius: '99px',
  zIndex: 2,
};

const timelineLineStyle: React.CSSProperties = {
  width: '1px',
  flex: 1,
  backgroundColor: 'var(--border-color)',
  margin: '4px 0',
};

const timelineContentStyle: React.CSSProperties = {
  flex: 1,
  paddingBottom: '20px',
};

const timelineHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

const noTasksBoxStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '60px',
  background: 'rgba(255, 255, 255, 0.02)',
  border: '1px dashed var(--border-color)',
  borderRadius: '16px',
};

const taskCardStyle: React.CSSProperties = {
  background: 'rgba(255, 255, 255, 0.02)',
  border: '1px solid var(--border-color)',
  borderRadius: '16px',
  padding: '20px',
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
};

const taskCardHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  borderBottom: '1px solid var(--border-color)',
  paddingBottom: '16px',
};

const taskPlanSectionStyle: React.CSSProperties = {
  background: 'rgba(10, 12, 16, 0.2)',
  padding: '16px',
  borderRadius: '12px',
  border: '1px solid var(--border-color)',
};

const taskPlanStepItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  background: 'rgba(255, 255, 255, 0.01)',
  padding: '8px 12px',
  borderRadius: '8px',
};

const registryGridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: '20px',
};

const registryCardStyle: React.CSSProperties = {
  background: 'rgba(255, 255, 255, 0.02)',
  border: '1px solid var(--border-color)',
  borderRadius: '16px',
  padding: '20px',
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
  transition: 'opacity 0.2s ease',
};

const registryCardHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

const toggleButtonStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  display: 'inline-flex',
};

const registryLabelStyle: React.CSSProperties = {
  fontSize: '11px',
  fontWeight: '700',
  color: '#6b7280',
  textTransform: 'uppercase',
};

