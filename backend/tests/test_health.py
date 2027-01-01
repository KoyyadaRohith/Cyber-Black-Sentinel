from app import create_app


def test_health_endpoint():
    """Verify GET /api/health returns the expected Phase 2 verification payload."""
    app = create_app("testing")
    client = app.test_client()

    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.get_json() == {
        "status": "success",
        "message": "Cyber Black Sentinel backend is running",
        "version": "1.0.0",
    }
