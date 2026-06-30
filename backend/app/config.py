import os

class Settings:
    PROJECT_NAME: str = "Nexus AI"
    API_V1_STR: str = "/api/v1"
    SECRET_KEY: str = os.getenv("SECRET_KEY", "nexus-ai-super-secret-key-development-only")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # Database configuration (defaults to SQLite for plug-and-play local execution)
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./nexus_ai.db")
    
    # LLM Settings (Ollama details)
    OLLAMA_BASE_URL: str = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
    OLLAMA_MODEL: str = os.getenv("OLLAMA_MODEL", "llama3.3")
    
    # Local fallback option
    USE_MOCK_LLM: bool = os.getenv("USE_MOCK_LLM", "True").lower() == "true"

settings = Settings()
