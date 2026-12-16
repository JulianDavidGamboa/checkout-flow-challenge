# syntax=docker/dockerfile:1

# ---- build: Vite bakes the public settings into the bundle ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json tsconfig.app.json tsconfig.node.json vite.config.ts ./
COPY public ./public
COPY src ./src
# Public values only (the payment public key is meant for browsers). Never pass a private key here.
ARG VITE_API_URL
ARG VITE_PAYMENT_API_URL
ARG VITE_PAYMENT_PUBLIC_KEY
ENV VITE_API_URL=$VITE_API_URL \
    VITE_PAYMENT_API_URL=$VITE_PAYMENT_API_URL \
    VITE_PAYMENT_PUBLIC_KEY=$VITE_PAYMENT_PUBLIC_KEY
RUN npm run build

# ---- runtime: unprivileged nginx serving static files with security headers ----
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime
# The CSP must allow the origins the browser calls. Set API_ORIGIN and PAYMENT_API_URL at `docker run -e`;
# the payment origin is derived from the URL. Without PAYMENT_API_URL the CSP blocks the provider on purpose.
ENV API_ORIGIN=http://localhost:3000 \
    NGINX_ENVSUBST_FILTER='^(API|PAYMENT_API)_ORIGIN$'
COPY --chmod=755 nginx/19-payment-origin.envsh /docker-entrypoint.d/19-payment-origin.envsh
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
