import pytest
from fastapi.testclient import TestClient
from src.api import app

@pytest.fixture(scope="module")
def client():
    """FastAPI TestClient fixture"""
    with TestClient(app) as c:
        yield c
