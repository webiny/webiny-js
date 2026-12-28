# syntax=docker/dockerfile:1
#
# Production images for this project:
#   api    the API server (node start.mjs): GraphQL, uploads, file delivery and websockets.
#   admin  the Admin app, served by nginx, which also forwards /api/* to the api.
#
# `docker compose up --build` builds and runs both (see compose.yml). To build one on its own:
#   docker build --target api -t my-project-api .
#   docker build --target admin -t my-project-admin .
#
# Neither image contains secrets or URLs. The api reads them from its environment when it starts,
# so the same images run in every environment.

# --- deps: install dependencies once, for both builds -----------------------------------------------
# The builds run on Linux, so native modules in the api build (sharp, the SQLite driver) match the
# Linux image they run in, even when you build on a Mac.
FROM node:26-bookworm AS deps
WORKDIR /project
COPY . .
# The Node.js 26 image has neither yarn nor corepack.
RUN npm install --global corepack && corepack enable && yarn install --immutable

# --- build-api --------------------------------------------------------------------------------------
FROM deps AS build-api
RUN yarn webiny build api

# --- build-admin ------------------------------------------------------------------------------------
FROM deps AS build-admin
# Leave unset when the Admin image serves the API under /api (the default). Only when the API is on a
# domain of its own: its URL, for example
#   docker build --target admin --build-arg WEBINY_ADMIN_API_URL=https://api.example.com .
ARG WEBINY_ADMIN_API_URL=""
ENV WEBINY_ADMIN_API_URL=$WEBINY_ADMIN_API_URL
RUN yarn webiny build admin

# --- api --------------------------------------------------------------------------------------------
FROM node:26-bookworm-slim AS api
WORKDIR /app
COPY --from=build-api /project/.webiny/workspace/apps/api/graphql/build ./
ENV NODE_ENV=production
ENV PORT=3002
# Uploaded files, when webiny.config uses <Infra.FileStorage.Disk />. Mount a volume here.
ENV WEBINY_LOCAL_STORAGE_PATH=/data/storage
EXPOSE 3002
CMD ["node", "start.mjs"]

# --- admin ------------------------------------------------------------------------------------------
# The Admin calls the API at /api on its own domain, so this one image works on any domain. nginx
# sends /api/* to WEBINY_API_UPSTREAM.
FROM nginx:alpine AS admin
COPY --from=build-admin /project/.webiny/workspace/apps/admin/build /usr/share/nginx/html
COPY docker/admin.conf.template /etc/nginx/templates/default.conf.template
COPY docker/api-proxy.conf /etc/nginx/webiny/api-proxy.conf
ENV WEBINY_API_UPSTREAM=http://api:3002
EXPOSE 80
