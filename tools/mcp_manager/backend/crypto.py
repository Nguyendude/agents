from cryptography.fernet import Fernet
import os
import base64


def get_cipher():
    """Get Fernet cipher instance using encryption key from Replit secrets."""
    encryption_key = os.getenv("MCP_ENCRYPTION_KEY")
    if not encryption_key:
        raise ValueError(
            "MCP_ENCRYPTION_KEY not found in environment variables. "
            "Please set this secret in Replit Secrets. "
            "Generate a key with: python -c 'from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())'"
        )
    
    try:
        return Fernet(encryption_key.encode() if isinstance(encryption_key, str) else encryption_key)
    except Exception as e:
        raise ValueError(f"Invalid encryption key format: {e}")


def encrypt_value(value: str) -> str:
    """Encrypt a string value."""
    cipher = get_cipher()
    return cipher.encrypt(value.encode()).decode()


def decrypt_value(encrypted: str) -> str:
    """Decrypt an encrypted string value."""
    cipher = get_cipher()
    return cipher.decrypt(encrypted.encode()).decode()
