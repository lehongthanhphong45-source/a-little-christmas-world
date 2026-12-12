"""Decoration + furniture catalog. Everything here is FREE — there is no price
field on purpose (no payments, no tokens, no subscriptions). The frontend maps
`shape` to a procedural low-poly mesh; unknown shapes fall back to a box."""

CATALOG: list[dict] = [
    # ---- Sân ngoài (exterior) ----
    {"id": "cot_cay_thong", "name": "Cây thông Noel", "category": "exterior", "shape": "tree_big"},
    {"id": "cot_nguoi_tuyet", "name": "Người tuyết", "category": "exterior", "shape": "snowman"},
    {"id": "cot_hop_qua", "name": "Hộp quà", "category": "exterior", "shape": "gift"},
    {"id": "cot_den_phong", "name": "Đèn phố", "category": "exterior", "shape": "lamp_post"},
    {"id": "cot_hang_rao", "name": "Hàng rào tuyết", "category": "exterior", "shape": "fence"},
    {"id": "cot_keo_gay", "name": "Kẹo gậy", "category": "exterior", "shape": "candy"},
    {"id": "cot_bang_ghe", "name": "Ghế băng tuyết", "category": "exterior", "shape": "bench"},
    {"id": "cot_hop_thu", "name": "Hộp thư Noel", "category": "exterior", "shape": "mailbox"},
    # ---- Trong nhà (interior) ----
    {"id": "noi_giuong", "name": "Giường ngủ ấm", "category": "interior", "shape": "bed"},
    {"id": "noi_ban_go", "name": "Bàn gỗ", "category": "interior", "shape": "table"},
    {"id": "noi_ghe_go", "name": "Ghế gỗ", "category": "interior", "shape": "chair"},
    {"id": "noi_sofa", "name": "Ghế bành nhung", "category": "interior", "shape": "sofa"},
    {"id": "noi_tham", "name": "Thảm len Bắc Âu", "category": "interior", "shape": "rug"},
    {"id": "noi_lo_suoi", "name": "Lò sưởi ấm cúng", "category": "interior", "shape": "fireplace"},
    {"id": "noi_den", "name": "Đèn đứng", "category": "interior", "shape": "floor_lamp"},
    {"id": "noi_ke_sach", "name": "Kệ sách", "category": "interior", "shape": "bookshelf"},
    {"id": "noi_cay_thong_nho", "name": "Cây thông mini", "category": "interior", "shape": "tree_small"},
    {"id": "noi_banh_gung", "name": "Bánh gừng", "category": "interior", "shape": "gingerbread"},
]

CATALOG_BY_ID: dict[str, dict] = {item["id"]: item for item in CATALOG}

INTERIOR_BOUND = 4.2   # |x|,|z| inside the room
EXTERIOR_BOUND = 6.5   # |x|,|z| on the house plot
MAX_ITEMS = 80


def validate_layout(items: list[dict]) -> str | None:
    """Return a Vietnamese error string, or None when the layout is valid."""
    if len(items) > MAX_ITEMS:
        return f"Nhà chỉ chứa tối đa {MAX_ITEMS} món đồ."
    seen: set[tuple[float, float, str]] = set()
    for item in items:
        info = CATALOG_BY_ID.get(item.get("item_id", ""))
        if not info:
            return "Có món đồ không nằm trong danh mục miễn phí."
        area = item.get("area")
        if area not in ("interior", "exterior"):
            return "Vị trí đồ phải là 'interior' hoặc 'exterior'."
        x, z = item.get("x", 0), item.get("z", 0)
        if not isinstance(x, (int, float)) or not isinstance(z, (int, float)):
            return "Tọa độ món đồ không hợp lệ."
        bound = INTERIOR_BOUND if area == "interior" else EXTERIOR_BOUND
        if abs(x) > bound or abs(z) > bound:
            return "Món đồ nằm ngoài phạm vi nhà."
        cell = (round(float(x) * 2) / 2, round(float(z) * 2) / 2, area)
        if cell in seen:
            return "Hai món đồ không thể đặt cùng một chỗ."
        seen.add(cell)
    return None
