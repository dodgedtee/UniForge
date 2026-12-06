"""Per-listing AES-256-GCM encryption for chat messages and media attachments."""

from __future__ import annotations

import base64
import os

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

from backend.config import SECRET_KEY

TEXT_PREFIX = "enc:v1:"
BINARY_MAGIC = b"UFENC1"
NONCE_BYTES = 12


def _derive_key(listing_id: int) -> bytes:
    master = (os.getenv("UNIFORGE_CHAT_KEY") or SECRET_KEY).encode("utf-8")
    hkdf = HKDF(
        algorithm=hashes.SHA256(),
        length=32,
        salt=b"uniforge-chat-v1",
        info=f"listing-{listing_id}".encode("utf-8"),
    )
    return hkdf.derive(master)


def encrypt_text(listing_id: int, plaintext: str) -> str:
    """Encrypt message body with per-listing AES-256-GCM; return enc:v1: payload."""
    if plaintext == "":
        return ""
    nonce = os.urandom(NONCE_BYTES)
    aad = f"listing:{listing_id}:text".encode("utf-8")
    ciphertext = AESGCM(_derive_key(listing_id)).encrypt(nonce, plaintext.encode("utf-8"), aad)
    return TEXT_PREFIX + base64.b64encode(nonce + ciphertext).decode("ascii")


def decrypt_text(listing_id: int, stored: str) -> tuple[str, bool]:
    """Decrypt stored message body; returns (plaintext, is_encrypted)."""
    if stored == "":
        return "", True
    if not stored.startswith(TEXT_PREFIX):
        return stored, False
    payload = base64.b64decode(stored.removeprefix(TEXT_PREFIX).encode("ascii"))
    nonce, ciphertext = payload[:NONCE_BYTES], payload[NONCE_BYTES:]
    aad = f"listing:{listing_id}:text".encode("utf-8")
    try:
        plaintext = AESGCM(_derive_key(listing_id)).decrypt(nonce, ciphertext, aad).decode("utf-8")
        return plaintext, True
    except (InvalidTag, UnicodeDecodeError, ValueError):
        return "[Unable to decrypt message]", False


def encrypt_bytes(listing_id: int, raw: bytes) -> bytes:
    """Encrypt binary attachment bytes for at-rest storage on disk."""
    nonce = os.urandom(NONCE_BYTES)
    aad = f"listing:{listing_id}:blob".encode("utf-8")
    ciphertext = AESGCM(_derive_key(listing_id)).encrypt(nonce, raw, aad)
    return BINARY_MAGIC + nonce + ciphertext


def decrypt_bytes(listing_id: int, blob: bytes) -> bytes:
    """Decrypt binary attachment bytes stored by encrypt_bytes."""
    if not blob.startswith(BINARY_MAGIC):
        raise ValueError("Attachment payload header is invalid.")
    payload = blob[len(BINARY_MAGIC):]
    nonce, ciphertext = payload[:NONCE_BYTES], payload[NONCE_BYTES:]
    aad = f"listing:{listing_id}:blob".encode("utf-8")
    return AESGCM(_derive_key(listing_id)).decrypt(nonce, ciphertext, aad)
