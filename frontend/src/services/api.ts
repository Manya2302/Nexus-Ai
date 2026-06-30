const API_BASE_URL = 'http://127.0.0.1:8000/api/v1';

const getHeaders = (isMultipart = false) => {
  const headers: Record<string, string> = {};
  if (!isMultipart) {
    headers['Content-Type'] = 'application/json';
  }
  const token = localStorage.getItem('nexus_token');
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

export const api = {
  // Authentication
  async register(name: string, email: string, password: string, role = 'user') {
    const res = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ name, email, password, role }),
    });
    if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Registration failed'); }
    return res.json();
  },

  async login(email: string, password: string) {
    const formData = new URLSearchParams();
    formData.append('username', email);
    formData.append('password', password);
    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formData.toString(),
    });
    if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Login failed'); }
    const data = await res.json();
    localStorage.setItem('nexus_token', data.access_token);
    return data;
  },

  async getMe() {
    const res = await fetch(`${API_BASE_URL}/auth/me`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) { localStorage.removeItem('nexus_token'); throw new Error('Session expired'); }
    return res.json();
  },

  async updatePreferences(preferences: Record<string, any>) {
    const res = await fetch(`${API_BASE_URL}/auth/me/preferences`, {
      method: 'PUT', headers: getHeaders(), body: JSON.stringify({ preferences }),
    });
    if (!res.ok) throw new Error('Failed to update preferences');
    return res.json();
  },

  // Agents
  async getAgents() {
    const res = await fetch(`${API_BASE_URL}/agents/`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch agents');
    return res.json();
  },

  async updateAgentStatus(agentId: number, status: 'active' | 'inactive') {
    const res = await fetch(`${API_BASE_URL}/agents/${agentId}/status`, {
      method: 'PUT', headers: getHeaders(), body: JSON.stringify({ status }),
    });
    if (!res.ok) throw new Error('Failed to update agent status');
    return res.json();
  },

  async sendCommand(text: string) {
    const res = await fetch(`${API_BASE_URL}/agents/command`, {
      method: 'POST', headers: getHeaders(), body: JSON.stringify({ text }),
    });
    if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Command failed'); }
    return res.json();
  },

  // Voice
  async uploadVoice(audioBlob: Blob, promptHint?: string) {
    const formData = new FormData();
    formData.append('file', audioBlob, 'voice_command.wav');
    if (promptHint) formData.append('prompt_hint', promptHint);
    const res = await fetch(`${API_BASE_URL}/voice/stt`, {
      method: 'POST', headers: getHeaders(true), body: formData,
    });
    if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Voice processing failed'); }
    return res.json();
  },

  // Tasks & Plans
  async getTasks() {
    const res = await fetch(`${API_BASE_URL}/tasks/`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch tasks');
    return res.json();
  },

  async updatePlanStep(planId: number, stepId: number, status: string) {
    const res = await fetch(`${API_BASE_URL}/tasks/plans/${planId}/step?step_id=${stepId}&status=${status}`, {
      method: 'PUT', headers: getHeaders(),
    });
    if (!res.ok) throw new Error('Failed to update step status');
    return res.json();
  },

  async getTaskLogs(taskId: number) {
    const res = await fetch(`${API_BASE_URL}/tasks/${taskId}/logs`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch task execution logs');
    return res.json();
  },

  async getConversations() {
    const res = await fetch(`${API_BASE_URL}/auth/me/conversations`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch conversations');
    return res.json();
  },

  // ── Phase 2: Integrations ──────────────────────────────────────────────────

  async getIntegrations() {
    const res = await fetch(`${API_BASE_URL}/integrations/`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch integrations');
    return res.json();
  },

  async createIntegration(data: { name: string; platform_type: string; category: string; icon?: string; description?: string }) {
    const res = await fetch(`${API_BASE_URL}/integrations/`, {
      method: 'POST', headers: getHeaders(), body: JSON.stringify(data),
    });
    if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed to create integration'); }
    return res.json();
  },

  async deleteIntegration(id: number) {
    const res = await fetch(`${API_BASE_URL}/integrations/${id}`, { method: 'DELETE', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to delete integration');
  },

  async storeCredentials(integrationId: number, credentials: Record<string, string>) {
    const res = await fetch(`${API_BASE_URL}/integrations/${integrationId}/credentials`, {
      method: 'POST', headers: getHeaders(), body: JSON.stringify({ credentials }),
    });
    if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed to store credentials'); }
    return res.json();
  },

  async getCredentialsMasked(integrationId: number) {
    const res = await fetch(`${API_BASE_URL}/integrations/${integrationId}/credentials`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch credentials');
    return res.json();
  },

  async validateIntegration(integrationId: number) {
    const res = await fetch(`${API_BASE_URL}/integrations/${integrationId}/validate`, {
      method: 'POST', headers: getHeaders(),
    });
    if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Validation failed'); }
    return res.json();
  },

  async toggleIntegration(integrationId: number) {
    const res = await fetch(`${API_BASE_URL}/integrations/${integrationId}/toggle`, {
      method: 'PUT', headers: getHeaders(),
    });
    if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Toggle failed'); }
    return res.json();
  },

  async getPermissions(integrationId: number) {
    const res = await fetch(`${API_BASE_URL}/integrations/${integrationId}/permissions`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch permissions');
    return res.json();
  },

  async updatePermission(integrationId: number, agentName: string, permissionType: string, isGranted: boolean) {
    const res = await fetch(`${API_BASE_URL}/integrations/${integrationId}/permissions`, {
      method: 'POST', headers: getHeaders(),
      body: JSON.stringify({ agent_name: agentName, permission_type: permissionType, is_granted: isGranted }),
    });
    if (!res.ok) throw new Error('Failed to update permission');
    return res.json();
  },

  async getIntegrationHealth(integrationId: number) {
    const res = await fetch(`${API_BASE_URL}/integrations/${integrationId}/health`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch health history');
    return res.json();
  },

  // ── Phase 2: Audit Logs ────────────────────────────────────────────────────

  async getAuditLogs(params?: { limit?: number; agent_name?: string; platform?: string; status?: string; is_simulation?: boolean }) {
    const query = new URLSearchParams();
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.agent_name) query.set('agent_name', params.agent_name);
    if (params?.platform) query.set('platform', params.platform);
    if (params?.status) query.set('status', params.status);
    if (params?.is_simulation !== undefined) query.set('is_simulation', String(params.is_simulation));
    const res = await fetch(`${API_BASE_URL}/audit/logs?${query}`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch audit logs');
    return res.json();
  },

  async getAuditStats() {
    const res = await fetch(`${API_BASE_URL}/audit/stats`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch audit stats');
    return res.json();
  },

  async getAgentHealth() {
    const res = await fetch(`${API_BASE_URL}/audit/agents/health`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch agent health');
    return res.json();
  },

  // ── Phase 2: Workflows ─────────────────────────────────────────────────────

  async getWorkflows() {
    const res = await fetch(`${API_BASE_URL}/workflows/`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch workflows');
    return res.json();
  },

  async createWorkflow(data: { workflow_name: string; trigger_command?: string; task_id?: number; steps: any[] }) {
    const res = await fetch(`${API_BASE_URL}/workflows/`, {
      method: 'POST', headers: getHeaders(), body: JSON.stringify(data),
    });
    if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed to create workflow'); }
    return res.json();
  },

  async getWorkflow(id: number) {
    const res = await fetch(`${API_BASE_URL}/workflows/${id}`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch workflow');
    return res.json();
  },

  async getWorkflowTemplates() {
    const res = await fetch(`${API_BASE_URL}/workflows/templates/list`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch workflow templates');
    return res.json();
  },

  // ── Phase 2: OAuth Flows ───────────────────────────────────────────────────

  async getGoogleOAuthUrl(integrationId: number) {
    const res = await fetch(`${API_BASE_URL}/oauth/google/start?integration_id=${integrationId}`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed to get OAuth URL'); }
    return res.json(); // { url: string, redirect_uri: string }
  },

  async getMicrosoftOAuthUrl(integrationId: number) {
    const res = await fetch(`${API_BASE_URL}/oauth/microsoft/start?integration_id=${integrationId}`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) { const err = await res.json(); throw new Error(err.detail || 'Failed to get OAuth URL'); }
    return res.json();
  },

  // ── Phase 3: Decision Intelligence & Org Memory Layer ──────────────────────

  async getMemory(query?: string, category?: string) {
    const params = new URLSearchParams();
    if (query) params.set('query', query);
    if (category) params.set('category', category);
    const res = await fetch(`${API_BASE_URL}/intelligence/memory?${params}`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch memories');
    return res.json();
  },

  async createMemory(data: { title: string; content: string; category: string; source: string; metadata_json?: Record<string, any> }) {
    const res = await fetch(`${API_BASE_URL}/intelligence/memory`, {
      method: 'POST', headers: getHeaders(), body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to save memory item');
    return res.json();
  },

  async explainDelay(projectName: string) {
    const res = await fetch(`${API_BASE_URL}/intelligence/memory/explain?project_name=${encodeURIComponent(projectName)}`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch delay explanation');
    return res.json();
  },

  async getDecisions() {
    const res = await fetch(`${API_BASE_URL}/intelligence/decisions`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch decisions');
    return res.json();
  },

  async askDecision(question: string) {
    const res = await fetch(`${API_BASE_URL}/intelligence/decisions/ask`, {
      method: 'POST', headers: getHeaders(), body: JSON.stringify({ question }),
    });
    if (!res.ok) throw new Error('Failed to get strategic recommendation');
    return res.json();
  },

  async submitDecisionFeedback(data: { recommendation_text: string; context_query: string; confidence_score: number; feedback: 'accepted' | 'rejected' }) {
    const res = await fetch(`${API_BASE_URL}/intelligence/decisions/feedback`, {
      method: 'POST', headers: getHeaders(), body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to submit feedback');
    return res.json();
  },

  async getRisks() {
    const res = await fetch(`${API_BASE_URL}/intelligence/risks`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch risks');
    return res.json();
  },

  async triggerRiskScan() {
    const res = await fetch(`${API_BASE_URL}/intelligence/risks/scan`, { method: 'POST', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to scan organizational risks');
    return res.json();
  },

  async getDashboardAnalytics() {
    const res = await fetch(`${API_BASE_URL}/intelligence/analytics`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch intelligence analytics');
    return res.json();
  },

  async getKnowledgeGraph() {
    const res = await fetch(`${API_BASE_URL}/intelligence/graph`, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch knowledge graph');
    return res.json();
  },

  async queryKnowledgeGraph(question: string) {
    const res = await fetch(`${API_BASE_URL}/intelligence/graph/query`, {
      method: 'POST', headers: getHeaders(), body: JSON.stringify({ question }),
    });
    if (!res.ok) throw new Error('Failed to query knowledge graph');
    return res.json();
  },
};
