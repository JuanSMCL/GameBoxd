"""Esquemas Pydantic: definen qué JSON entra y sale de la API.

Están separados de los modelos SQLAlchemy a propósito: así nunca se devuelve
por error un campo interno (como el hash de la contraseña).
"""
