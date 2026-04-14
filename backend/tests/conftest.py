"""Pytest session config — ensure TESTING=1 so app.database uses NullPool."""
import os

os.environ.setdefault("TESTING", "1")
