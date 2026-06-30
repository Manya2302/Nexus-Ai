"""
Organizational Memory Agent
==========================
Become the long-term memory of the organization. Stores meetings, decisions,
tasks, conversations, projects, and documents metadata. Offers semantic
and keyword-based memory retrieval.
"""
import json
import httpx
import re
import datetime
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from ..models import OrganizationalMemory, Task, Plan, Conversation
from ..config import settings

try:
    import chromadb
    from chromadb.utils import embedding_functions
    CHROMA_AVAILABLE = True
except ImportError:
    CHROMA_AVAILABLE = False

class MemoryAgent:
    def __init__(self):
        self.ollama_url = f"{settings.OLLAMA_BASE_URL}/api/embeddings"
        self.chroma_client = None
        self.collection = None
        if CHROMA_AVAILABLE:
            try:
                self.chroma_client = chromadb.PersistentClient(path="./chroma_db")
                self.sentence_transformer_ef = embedding_functions.SentenceTransformerEmbeddingFunction(model_name="all-MiniLM-L6-v2")
                self.collection = self.chroma_client.get_or_create_collection(
                    name="org_memory",
                    embedding_function=self.sentence_transformer_ef
                )
            except Exception as e:
                print(f"ChromaDB setup failed: {e}")

    async def get_embedding(self, text: str) -> Optional[List[float]]:
        """Generates embedding vector via Ollama or returns None if mocked/failed."""
        if settings.USE_MOCK_LLM:
            return None
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                response = await client.post(
                    self.ollama_url,
                    json={
                        "model": settings.OLLAMA_MODEL,
                        "prompt": text
                    }
                )
                if response.status_code == 200:
                    data = response.json()
                    return data.get("embedding")
        except Exception as e:
            print(f"Ollama embeddings failed: {e}. Falling back to keyword memory search.")
        return None

    async def store_memory(
        self, 
        db: Session, 
        title: str, 
        content: str, 
        category: str, 
        source: str, 
        metadata_json: Optional[Dict[str, Any]] = None
    ) -> OrganizationalMemory:
        """Stores a new memory record, generating embeddings asynchronously or on the fly."""
        meta = metadata_json or {}
        
        memory = OrganizationalMemory(
            title=title,
            content=content,
            category=category,
            source=source,
            metadata_json=meta,
            created_at=datetime.datetime.utcnow()
        )
        db.add(memory)
        db.commit()
        db.refresh(memory)
        
        # Store in ChromaDB for Real Semantic Search
        if self.collection:
            try:
                self.collection.add(
                    documents=[f"{title} {content}"],
                    metadatas=[{"category": category, "source": source}],
                    ids=[str(memory.id)]
                )
            except Exception as e:
                print(f"ChromaDB insert failed: {e}")
                
        return memory

    def _cosine_similarity(self, v1: List[float], v2: List[float]) -> float:
        if not v1 or not v2 or len(v1) != len(v2):
            return 0.0
        dot_product = sum(a * b for a, b in zip(v1, v2))
        magnitude_v1 = sum(a * a for a in v1) ** 0.5
        magnitude_v2 = sum(b * b for b in v2) ** 0.5
        if magnitude_v1 * magnitude_v2 == 0:
            return 0.0
        return dot_product / (magnitude_v1 * magnitude_v2)

    async def search_memory(self, db: Session, query: str, limit: int = 5) -> List[Dict[str, Any]]:
        """
        Searches organizational memory using ChromaDB semantic search if available.
        Falls back to keyword search if ChromaDB is not configured.
        """
        if self.collection:
            try:
                results = self.collection.query(
                    query_texts=[query],
                    n_results=limit
                )
                if results['ids'] and len(results['ids'][0]) > 0:
                    output = []
                    for idx, mem_id in enumerate(results['ids'][0]):
                        mem_record = db.query(OrganizationalMemory).filter(OrganizationalMemory.id == int(mem_id)).first()
                        distance = results['distances'][0][idx] if 'distances' in results and results['distances'] else 0.0
                        # Convert distance to a pseudo-similarity score
                        score = max(0.0, 1.0 - distance)
                        if mem_record:
                            output.append({
                                "id": mem_record.id,
                                "title": mem_record.title,
                                "content": mem_record.content,
                                "category": mem_record.category,
                                "source": mem_record.source,
                                "metadata": mem_record.metadata_json,
                                "score": round(score, 3),
                                "created_at": mem_record.created_at.isoformat()
                            })
                    return output
            except Exception as e:
                print(f"ChromaDB search failed: {e}. Falling back to keyword search.")

        # Text-based keyword match fallback
        memories = db.query(OrganizationalMemory).all()
        results_fallback = []
        query_words = set(re.findall(r"\w+", query.lower()))

        for mem in memories:
            score = 0.0
            mem_words = set(re.findall(r"\w+", (mem.title + " " + mem.content).lower()))
            if query_words and mem_words:
                intersection = query_words.intersection(mem_words)
                union = query_words.union(mem_words)
                score = len(intersection) / len(union) if union else 0.0
                title_words = set(re.findall(r"\w+", mem.title.lower()))
                if query_words.intersection(title_words):
                    score += 0.2
            results_fallback.append((mem, score))

        results_fallback.sort(key=lambda x: x[1], reverse=True)
        
        output = []
        for mem, score in results_fallback[:limit]:
            if score > 0.05 or not query:  # Minimum relevance threshold or return all if empty query
                output.append({
                    "id": mem.id,
                    "title": mem.title,
                    "content": mem.content,
                    "category": mem.category,
                    "source": mem.source,
                    "metadata": mem.metadata_json,
                    "score": round(score, 3),
                    "created_at": mem.created_at.isoformat()
                })
        return output

    async def explain_delay(self, db: Session, project_name: str) -> Dict[str, Any]:
        """
        Retrieves meeting discussions, decisions, assigned tasks, and delayed milestones
        for a specific project to generate a complete explanation of delays.
        """
        # Fetch relevant memories
        memories = await self.search_memory(db, f"delay {project_name}", limit=10)
        
        # Pull tasks for this project if any
        tasks = db.query(Task).filter(
            (Task.title.like(f"%{project_name}%")) | (Task.description.like(f"%{project_name}%"))
        ).all()
        
        # Filter memories by category
        meetings = [m for m in memories if m["category"] in ("meeting", "meeting_outcome")]
        decisions = [m for m in memories if m["category"] in ("decision", "Strategic", "Technical", "Operational", "Project")]
        
        explanation_bullet = []
        if memories:
            explanation_bullet.append(f"Based on organizational memory search for '{project_name}':")
            for m in memories[:3]:
                explanation_bullet.append(f"- [{m['category'].upper()} from {m['source']}]: {m['title']} - {m['content']}")
        
        task_bullets = []
        if tasks:
            task_bullets.append(f"Identified {len(tasks)} related tasks:")
            for t in tasks[:3]:
                task_bullets.append(f"- Task '{t.title}': Status is '{t.status}', progress is {t.progress_percentage}%")
                
        reason = "No detailed delay evidence found."
        if explanation_bullet or task_bullets:
            reason = "\n".join(explanation_bullet + task_bullets)
            
        return {
            "project": project_name,
            "explanation": reason,
            "evidence_count": len(memories) + len(tasks),
            "sources": list(set([m["source"] for m in memories]))
        }
