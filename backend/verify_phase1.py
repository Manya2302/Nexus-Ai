import requests
import time

BASE = 'http://127.0.0.1:8000/api/v1'

# 1. Login
print("=== FEATURE 1: AUTH + MEMORY SYSTEM ===")
r = requests.post(f'{BASE}/auth/login', data={'username': 'admin@nexus.ai', 'password': 'password123'})
token = r.json()['access_token']
headers = {'Authorization': f'Bearer {token}'}
print(f"LOGIN OK. Token acquired.")

# 2. Get agents - verify version + health_state
print("\n=== FEATURE 6: AGENT REGISTRY (version + health_state) ===")
r = requests.get(f'{BASE}/agents/', headers=headers)
agents = r.json()
print(f"Total agents registered: {len(agents)}")
for a in agents:
    hs = a.get("health_state", "N/A")
    ver = a.get("version", "N/A")
    print(f"  [{hs}] {a['name']}  v{ver}  status={a['status']}")

# 3. Send a scheduling command (Features 2, 3, 4, 5, 7)
print("\n=== FEATURE 4: CONFIDENCE SCORING ===")
r = requests.post(f'{BASE}/agents/command', json={'text': 'Schedule a leadership meeting next Tuesday.'}, headers=headers)
resp = r.json()
task = resp.get('task')
intent = resp.get('intent', {})
print(f"Intent type: {intent.get('type')}  Confidence: {intent.get('confidence')}%")
print(f"Routing reason: {intent.get('routing_reason', 'N/A')[:100]}")

if task:
    print(f"\n=== FEATURE 2: TASK LIFECYCLE ===")
    print(f"Task ID: {task['id']}  Status: {task['status']}  Agent: {task['assigned_agent']}")
    print(f"Confidence score (DB): {task.get('confidence_score')}  Progress: {task.get('progress_percentage')}%")
    print(f"Created: {task.get('created_at')}  Completed: {task.get('completed_at')}")
else:
    print("ERROR: No task returned from command!")
    exit(1)

# 4. Get task logs immediately
print("\n=== FEATURE 7: EXECUTION LOG STREAM ===")
r = requests.get(f'{BASE}/tasks/{task["id"]}/logs', headers=headers)
logs = r.json()
print(f"Execution logs ({len(logs)} entries):")
for log in logs:
    print(f"  [{log['event_type']}] {log['message'][:90]}")

# 5. Wait for simulator to progress
print("\n=== FEATURE 5: AGENT EXECUTION SIMULATOR ===")
print("Waiting 6s for simulator to tick...")
time.sleep(6)
r = requests.get(f'{BASE}/tasks/{task["id"]}', headers=headers)
t = r.json()
print(f"After 6s: status={t['status']}  progress={t['progress_percentage']}%")
r = requests.get(f'{BASE}/tasks/{task["id"]}/logs', headers=headers)
logs2 = r.json()
print(f"Log count now: {len(logs2)} (was {len(logs)})")
if len(logs2) > len(logs):
    print("NEW logs added by simulator:")
    for log in logs2[len(logs):]:
        print(f"  [{log['event_type']}] {log['message'][:90]}")

# 6. Check all tasks (lifecycle)
print("\n=== FEATURE 2: TASK LIFECYCLE TRACKING (all tasks) ===")
r = requests.get(f'{BASE}/tasks/', headers=headers)
all_tasks = r.json()
for t2 in all_tasks:
    print(f"  Task #{t2['id']}: {t2['title']}")
    print(f"    Status: {t2['status']}  Progress: {t2.get('progress_percentage')}%  Completed: {t2.get('completed_at')}")

# 7. Test duplicate detection
print("\n=== FEATURE 3: DUPLICATE TASK DETECTION ===")
count_before = len(all_tasks)
r = requests.post(f'{BASE}/agents/command', json={'text': 'Schedule a leadership meeting next Tuesday.'}, headers=headers)
dup = r.json()
dup_text = dup.get("text", "")
print(f"Duplicate command response: {dup_text[:180]}")
r = requests.get(f'{BASE}/tasks/', headers=headers)
count_after = len(r.json())
print(f"Tasks before: {count_before}  After duplicate: {count_after}  (should be same!)")
if count_after == count_before:
    print("SUCCESS: Duplicate detected - no new task created!")
else:
    print("FAILURE: Duplicate detection missed - new task was created!")

# 8. Get conversations (organizational memory)
print("\n=== FEATURE 1: ORGANIZATIONAL MEMORY - CONVERSATIONS ===")
r = requests.get(f'{BASE}/auth/me/conversations', headers=headers)
convos = r.json()
print(f"Stored conversations: {len(convos)}")
for c in convos[-4:]:
    print(f"  [{c['sender']}] {c['text'][:80]}")

# 9. Memory preference saving
print("\n=== FEATURE 1: PREFERENCE SAVING VIA NATURAL LANGUAGE ===")
r = requests.post(f'{BASE}/agents/command', json={'text': 'My preferred meeting time is 11 AM'}, headers=headers)
mem = r.json()
print(f"Response: {mem.get('text', '')[:160]}")

print("\n" + "="*60)
print("PHASE 1 VERIFICATION COMPLETE")
print("="*60)
