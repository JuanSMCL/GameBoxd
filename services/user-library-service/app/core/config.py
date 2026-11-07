"""Configuración del servicio, leída del archivo .env (o de variables de entorno).

pydantic-settings valida los tipos: si falta una variable obligatoria o tiene
un valor incorrecto, el servicio no arranca y te dice cuál es.
En Docker (fase 8) se usan los mismos nombres de variables con otros valores.
"""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    database_url: str
    test_database_url: str = ""
    jwt_secret: str
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60
    sql_echo: bool = False


settings = Settings()
