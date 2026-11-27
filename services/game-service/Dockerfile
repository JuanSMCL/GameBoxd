# Game Service (Node.js + TypeScript)
# Build en DOS etapas: la primera compila TypeScript; la segunda solo lleva
# el JavaScript compilado y las dependencias de producción (imagen más pequeña).

# ---------- Etapa 1: compilar ----------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

# ---------- Etapa 2: imagen final ----------
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist

# El usuario "node" ya existe en la imagen oficial: no ejecutar como root
USER node
EXPOSE 3001
CMD ["node", "dist/server.js"]
