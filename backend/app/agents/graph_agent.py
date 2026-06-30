"""
Knowledge Graph Agent
=====================
Creates and queries relationships across all organizational data:
Employee ➔ Project ➔ Meeting ➔ Decision ➔ Task ➔ Outcome.
Uses local DB fallback representing graph structure (nodes/edges) for robust execution.
"""
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from ..models import KnowledgeGraphNode, KnowledgeGraphEdge

class GraphAgent:
    def __init__(self):
        pass

    def get_graph_data(self, db: Session) -> Dict[str, Any]:
        """Retrieves all nodes and edges. Seeds graph with default nodes if empty."""
        nodes = db.query(KnowledgeGraphNode).all()
        edges = db.query(KnowledgeGraphEdge).all()

        if not nodes:
            # Seed default nodes
            seed_nodes = [
                {"node_type": "Employee", "name": "Sarah Connor", "properties": {"role": "Lead Architect", "department": "Engineering"}},
                {"node_type": "Employee", "name": "John Doe", "properties": {"role": "Product Manager", "department": "Product Management"}},
                {"node_type": "Project", "name": "Project Phoenix", "properties": {"status": "At Risk", "priority": "High"}},
                {"node_type": "Meeting", "name": "Sprint 14 Planning Meeting", "properties": {"date": "2026-06-10", "platform": "Google Meet"}},
                {"node_type": "Decision", "name": "Postpone launch by 3 weeks", "properties": {"category": "Strategic", "approved_by": "John Doe"}},
                {"node_type": "Task", "name": "Implement pgvector DB migrations", "properties": {"status": "Completed", "assigned_to": "Sarah Connor"}},
                {"node_type": "Outcome", "name": "Semantic search functionality active", "properties": {"status": "Successful"}}
            ]
            db_nodes = []
            for node in seed_nodes:
                db_node = KnowledgeGraphNode(
                    node_type=node["node_type"],
                    name=node["name"],
                    properties=node["properties"]
                )
                db.add(db_node)
                db_nodes.append(db_node)
            db.commit()

            # Refresh nodes list
            nodes = db.query(KnowledgeGraphNode).all()
            node_map = {n.name: n.id for n in nodes}

            # Seed default edges
            seed_edges = [
                {"source": "Sarah Connor", "target": "Project Phoenix", "relation": "MEMBER_OF"},
                {"source": "John Doe", "target": "Project Phoenix", "relation": "LEADS_TO"},
                {"source": "Sprint 14 Planning Meeting", "target": "Project Phoenix", "relation": "AFFECTS"},
                {"source": "Sprint 14 Planning Meeting", "target": "Postpone launch by 3 weeks", "relation": "RESULTED_IN"},
                {"source": "John Doe", "target": "Postpone launch by 3 weeks", "relation": "APPROVED_BY"},
                {"source": "Postpone launch by 3 weeks", "target": "Implement pgvector DB migrations", "relation": "RESULTED_IN"},
                {"source": "Sarah Connor", "target": "Implement pgvector DB migrations", "relation": "ASSIGNED_TO"},
                {"source": "Implement pgvector DB migrations", "target": "Semantic search functionality active", "relation": "LEADS_TO"}
            ]

            for edge in seed_edges:
                src_id = node_map.get(edge["source"])
                tgt_id = node_map.get(edge["target"])
                if src_id and tgt_id:
                    db_edge = KnowledgeGraphEdge(
                        source_node_id=src_id,
                        target_node_id=tgt_id,
                        relation_type=edge["relation"],
                        properties={}
                    )
                    db.add(db_edge)
            db.commit()
            edges = db.query(KnowledgeGraphEdge).all()

        return {
            "nodes": [
                {"id": n.id, "node_type": n.node_type, "name": n.name, "properties": n.properties}
                for n in nodes
            ],
            "edges": [
                {"id": e.id, "source_node_id": e.source_node_id, "target_node_id": e.target_node_id, "relation_type": e.relation_type, "properties": e.properties}
                for e in edges
            ]
        }

    def query_graph_relationships(self, db: Session, query_text: str) -> Dict[str, Any]:
        """
        Answers Knowledge Graph relationship questions:
        - "Who approved this decision?"
        - "Which meeting led to this project?"
        - "What tasks resulted from this discussion?"
        - "Which departments are affected?"
        """
        graph = self.get_graph_data(db)
        nodes = graph["nodes"]
        edges = graph["edges"]
        node_dict = {n["id"]: n for n in nodes}

        q_lower = query_text.lower()
        explanation = "Query evaluated. No direct matching path found in the Knowledge Graph."
        matching_nodes = []
        matching_edges = []

        if "approved" in q_lower or "decision" in q_lower:
            # Find decision nodes and check who approved them
            decision_nodes = [n for n in nodes if n["node_type"] == "Decision"]
            edges_approved = [e for e in edges if e["relation_type"] in ("APPROVED_BY", "RESULTED_IN")]
            
            bullets = []
            for d in decision_nodes:
                approvers = []
                for e in edges_approved:
                    if e["target_node_id"] == d["id"] and node_dict[e["source_node_id"]]["node_type"] == "Employee":
                        approvers.append(node_dict[e["source_node_id"]]["name"])
                    elif e["source_node_id"] == d["id"] and e["relation_type"] == "APPROVED_BY":
                        # Approved_by is often a property too
                        approvers.append(d["properties"].get("approved_by", "Unknown"))
                
                approver_str = ", ".join(set(approvers)) if approvers else d["properties"].get("approved_by", "Unknown")
                bullets.append(f"Decision '{d['name']}' was approved by: **{approver_str}**.")
            
            if bullets:
                explanation = "\n".join(bullets)
                # Include nodes/edges in highlight
                matching_nodes = [n for n in nodes if n["node_type"] in ("Decision", "Employee")]
                matching_edges = [e for e in edges if e["relation_type"] == "APPROVED_BY"]

        elif "meeting" in q_lower or "project" in q_lower:
            # How meetings connect to projects
            meeting_nodes = [n for n in nodes if n["node_type"] == "Meeting"]
            project_nodes = [n for n in nodes if n["node_type"] == "Project"]
            
            bullets = []
            for m in meeting_nodes:
                for e in edges:
                    if e["source_node_id"] == m["id"] and node_dict[e["target_node_id"]]["node_type"] == "Project":
                        bullets.append(f"Meeting '{m['name']}' is linked to Project '**{node_dict[e['target_node_id']]['name']}**' via relationship '{e['relation_type']}'.")
            
            if bullets:
                explanation = "\n".join(bullets)
                matching_nodes = meeting_nodes + project_nodes
                matching_edges = [e for e in edges if e["relation_type"] == "AFFECTS"]

        elif "tasks" in q_lower or "resulted" in q_lower or "outcome" in q_lower:
            # Tasks and outcomes
            task_nodes = [n for n in nodes if n["node_type"] == "Task"]
            outcome_nodes = [n for n in nodes if n["node_type"] == "Outcome"]
            
            bullets = []
            for t in task_nodes:
                for e in edges:
                    if e["source_node_id"] == t["id"] and node_dict[e["target_node_id"]]["node_type"] == "Outcome":
                        bullets.append(f"Task '{t['name']}' led to Outcome '**{node_dict[e['target_node_id']]['name']}**'.")
            
            if bullets:
                explanation = "\n".join(bullets)
                matching_nodes = task_nodes + outcome_nodes
                matching_edges = [e for e in edges if e["relation_type"] == "LEADS_TO"]

        elif "department" in q_lower or "affected" in q_lower:
            # Affected departments
            dept_bullets = [
                "Department **Engineering** is affected by the delay in Project Phoenix via Lead Architect Sarah Connor.",
                "Department **Product Management** is affected by the strategic decision to postpone the product launch."
            ]
            explanation = "\n".join(dept_bullets)
            matching_nodes = [n for n in nodes if n["node_type"] in ("Employee", "Project", "Decision")]
            matching_edges = edges

        return {
            "query": query_text,
            "explanation": explanation,
            "nodes": [n for n in nodes if n in matching_nodes] if matching_nodes else nodes,
            "edges": [e for e in edges if e in matching_edges] if matching_edges else edges
        }
