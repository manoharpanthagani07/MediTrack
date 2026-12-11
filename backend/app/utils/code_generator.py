import secrets
from datetime import datetime


def generate_entity_code(prefix: str) -> str:
    date_part = datetime.utcnow().strftime("%y%m%d")
    rand_part = secrets.token_hex(3).upper()
    return f"{prefix}-{date_part}-{rand_part}"
