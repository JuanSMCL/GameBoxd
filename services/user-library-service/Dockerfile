# User & Library Service (Python + FastAPI)
FROM python:3.12-slim

# No generar .pyc y mostrar los logs al momento (sin búfer)
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Primero solo requirements.txt: si no cambia, Docker reutiliza esta capa
# y no vuelve a instalar las dependencias en cada build (mucho más rápido)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app

# No ejecutar como root dentro del contenedor
RUN useradd --create-home appuser
USER appuser

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
