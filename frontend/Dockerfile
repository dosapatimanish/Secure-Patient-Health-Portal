FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Where the browser reaches Keycloak. Fixed into the bundle at build time.
ARG VITE_OIDC_AUTHORITY=https://localhost:8444/realms/haven
RUN npm run build

FROM nginx:1.28-alpine
RUN apk add --no-cache openssl
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
