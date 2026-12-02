# Build do React (Vite) + servidor estatico (nginx) com proxy de /api.
# Build: docker build -t jadilson-frontend ./frontend/frontend-jadilson

# ---- Estagio 1: compila o frontend ----
FROM node:22-alpine AS build
WORKDIR /app
# Lock primeiro: camada cacheada so refaz quando as dependencias mudam.
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- Estagio 2: serve o dist + encaminha /api para a API ----
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

# Porta interna do compose (publicada apenas em 127.0.0.1:8080 no host,
# alcancavel somente pelo Caddy - ver docker-compose.yml).
EXPOSE 8080
