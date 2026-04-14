"""Create all database tables using SQLAlchemy create_all() — replaces Alembic migrations."""

from sqlalchemy import create_engine

from app.config import settings

# Import Base and all models so metadata is populated
from app.models.base import Base
from app.models import Visitor, Agent, Conversation, Message, WidgetConfig, KnowledgeBaseArticle  # noqa: F401

# Convert async URL to sync (asyncpg -> psycopg2)
sync_url = settings.database_url.replace("+asyncpg", "")

engine = create_engine(sync_url, echo=True)

if __name__ == "__main__":
    print("Creating tables...")
    Base.metadata.create_all(engine)
    print("Done.")
