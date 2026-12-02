import pytest

WIDGET = {"sku": "WID-001", "name": "Widget", "price_cents": 1250, "quantity": 10}


def create(client, **overrides):
    response = client.post("/products", json={**WIDGET, **overrides})
    assert response.status_code == 201, response.json()
    return response.json()["data"]


def test_create_product_returns_it_with_id_and_timestamps(client):
    product = create(client)

    assert product["id"] > 0
    assert product["sku"] == "WID-001"
    assert product["quantity"] == 10
    assert product["created_at"] == product["updated_at"]


def test_create_records_initial_stock_movement(client):
    product = create(client)

    movements = client.get(f"/products/{product['id']}/stock-movements").json()["data"]

    assert [(m["delta"], m["reason"], m["quantity_after"]) for m in movements] == [
        (10, "initial stock", 10)
    ]


def test_create_without_quantity_starts_empty_with_no_movement(client):
    product = create(client, quantity=0)

    movements = client.get(f"/products/{product['id']}/stock-movements").json()

    assert product["quantity"] == 0
    assert movements["data"] == []


def test_create_rejects_duplicate_sku(client):
    create(client)

    response = client.post("/products", json=WIDGET)

    assert response.status_code == 409
    assert response.json()["error"] == "A product with SKU 'WID-001' already exists"


@pytest.mark.parametrize(
    "payload",
    [
        {**WIDGET, "price_cents": -1},
        {**WIDGET, "quantity": -1},
        {**WIDGET, "name": "   "},
        {**WIDGET, "sku": "has space"},
        {"name": "No SKU", "price_cents": 1},
    ],
)
def test_create_rejects_invalid_payload_in_envelope(client, payload):
    response = client.post("/products", json=payload)

    assert response.status_code == 422
    assert response.json()["success"] is False
    assert response.json()["error"].startswith("Invalid request:")


def test_get_product_by_id(client):
    product = create(client)

    response = client.get(f"/products/{product['id']}")

    assert response.status_code == 200
    assert response.json()["data"] == product


def test_get_unknown_product_returns_404(client):
    response = client.get("/products/999")

    assert response.status_code == 404
    assert response.json()["error"] == "Product 999 not found"


def test_list_products_is_paginated_with_meta(client):
    for i in range(3):
        create(client, sku=f"SKU-{i}", name=f"Item {i}")

    body = client.get("/products", params={"limit": 2, "offset": 1}).json()

    assert [p["sku"] for p in body["data"]] == ["SKU-1", "SKU-2"]
    assert body["meta"] == {"total": 3, "limit": 2, "offset": 1}


def test_list_products_searches_name_and_sku(client):
    create(client, sku="APL-1", name="Apple")
    create(client, sku="BAN-1", name="Banana")
    create(client, sku="X-APPLE", name="Cider")

    body = client.get("/products", params={"q": "apple"}).json()

    assert sorted(p["sku"] for p in body["data"]) == ["APL-1", "X-APPLE"]
    assert body["meta"]["total"] == 2


def test_search_treats_wildcards_literally(client):
    create(client, sku="A-1", name="100% cotton")
    create(client, sku="A-2", name="Wool")

    body = client.get("/products", params={"q": "%"}).json()

    assert [p["sku"] for p in body["data"]] == ["A-1"]


def test_list_products_filters_low_stock(client):
    create(client, sku="LOW", quantity=2)
    create(client, sku="HIGH", quantity=50)

    body = client.get("/products", params={"low_stock_below": 5}).json()

    assert [p["sku"] for p in body["data"]] == ["LOW"]


def test_list_rejects_limit_above_maximum(client):
    assert client.get("/products", params={"limit": 101}).status_code == 422


def test_update_product_changes_only_given_fields(client):
    product = create(client)

    response = client.patch(f"/products/{product['id']}", json={"name": "Super widget"})

    updated = response.json()["data"]
    assert response.status_code == 200
    assert updated["name"] == "Super widget"
    assert updated["price_cents"] == 1250
    assert updated["quantity"] == 10


def test_update_requires_at_least_one_field(client):
    product = create(client)

    assert client.patch(f"/products/{product['id']}", json={}).status_code == 422


def test_update_cannot_change_quantity_directly(client):
    product = create(client)

    response = client.patch(f"/products/{product['id']}", json={"quantity": 99})

    assert response.status_code == 422


def test_update_rejects_sku_used_by_another_product(client):
    create(client, sku="TAKEN")
    other = create(client, sku="OTHER")

    response = client.patch(f"/products/{other['id']}", json={"sku": "TAKEN"})

    assert response.status_code == 409


def test_update_unknown_product_returns_404(client):
    assert client.patch("/products/999", json={"name": "x"}).status_code == 404


def test_delete_product_removes_it_and_its_history(client):
    product = create(client)

    response = client.delete(f"/products/{product['id']}")

    assert response.status_code == 200
    assert response.json()["data"] == {"id": product["id"]}
    assert client.get(f"/products/{product['id']}").status_code == 404
    assert client.get(f"/products/{product['id']}/stock-movements").status_code == 404


def test_delete_unknown_product_returns_404(client):
    assert client.delete("/products/999").status_code == 404


def test_stock_movement_adjusts_quantity_and_is_recorded(client):
    product = create(client)
    url = f"/products/{product['id']}/stock-movements"

    response = client.post(url, json={"delta": -3, "reason": "sale"})

    body = response.json()["data"]
    assert response.status_code == 201
    assert body["product"]["quantity"] == 7
    assert body["movement"]["delta"] == -3
    assert body["movement"]["quantity_after"] == 7
    history = client.get(url).json()
    assert [m["delta"] for m in history["data"]] == [-3, 10]
    assert history["meta"]["total"] == 2


def test_stock_movement_cannot_make_quantity_negative(client):
    product = create(client)
    url = f"/products/{product['id']}/stock-movements"

    response = client.post(url, json={"delta": -11})

    assert response.status_code == 409
    assert response.json()["error"] == "Insufficient stock: 10 available, 11 requested"
    assert client.get(f"/products/{product['id']}").json()["data"]["quantity"] == 10


def test_stock_movement_rejects_zero_delta(client):
    product = create(client)

    response = client.post(f"/products/{product['id']}/stock-movements", json={"delta": 0})

    assert response.status_code == 422


def test_stock_movement_on_unknown_product_returns_404(client):
    assert client.post("/products/999/stock-movements", json={"delta": 1}).status_code == 404
