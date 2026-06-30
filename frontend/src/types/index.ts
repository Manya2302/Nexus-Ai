export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  preferences: {
    meeting_time?: string;
    communication_style?: string;
    weekly_focus?: string;
    [key: string]: any;
  };
}

export interface Conversation {
  id: number;
  user_id: number;
  sender: 'user' | 'agent';
  text: string;
  audio_path: string | null;
  timestamp: string;
}

export interface PlanStep {
  id: number;
  description: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  agent: string;
}

export interface Plan {
  id: number;
  task_id: number;
  title: string;
  steps: PlanStep[];
  created_at: string;
}

export interface Task {
  id: number;
  user_id: number;
  title: string;
  description: string | null;
  status: 'Planning' | 'Assigned' | 'Executing' | 'Waiting' | 'Completed' | 'Failed' | 'pending' | 'in_progress' | 'completed' | 'failed';
  priority: 'low' | 'medium' | 'high';
  assigned_agent: string | null;
  confidence_score?: number;
  routing_reason?: string | null;
  progress_percentage?: number;
  created_at: string;
  updated_at: string;
  completed_at?: string | null;
  plans: Plan[];
}

export interface Agent {
  id: number;
  name: string;
  description: string;
  capabilities: string[];
  status: 'active' | 'inactive';
  version?: string;
  health_state?: 'healthy' | 'degraded' | 'offline';
  input_requirements: string;
  output_format: string;
}

export interface CommandResponse {
  text: string;
  intent: {
    type: 'schedule_meeting' | 'status_report' | 'risk_analysis' | 'create_tasks' | 'conversational';
    entities: Record<string, any>;
  };
  execution_plan: Plan | null;
  task: Task | null;
}
