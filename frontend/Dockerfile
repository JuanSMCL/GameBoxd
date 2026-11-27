# Frontend: Vite genera ficheros estáticos (HTML, JS, CSS) que sirve nginx.

# ---------- Etapa 1: compilar con Vite ----------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY ../../Downloads/fase8-docker-integracion/GameBoxd/frontend .
# Comprueba los tipos y genera dist/
RUN npm run build

# ---------- Etapa 2: servir con nginx ----------
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
