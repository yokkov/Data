import pytest


@pytest.mark.parametrize("headers", [{}, {"X-API-Key": "wrong-key-wrong-key"}])
def test_products_require_valid_api_key(anon_client, headers):
    response = anon_client.get("/products", headers=headers)

    assert response.status_code == 401
    assert response.json()["success"] is False
    assert response.json()["error"] == "Invalid or missing API key"
