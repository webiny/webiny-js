# Standalone GitHub Actions workflows

Example CI/CD for the **standalone hosting type** — the counterpart to the AWS workflows in
the parent folder. Instead of `webiny deploy` (which provisions AWS via Pulumi), these **build Docker
images and push them to a registry**; your container platform then pulls and runs them.

## What's here

The `Dockerfile` these workflows build is already in your project: `create-webiny-project` adds it
to every SQLite and Postgres standalone project, together with `docker/` (the Admin image's nginx
config) and a `compose.yml` that runs the whole project on one machine. The Dockerfile builds two
images:

- `api`: Node runs `node start.mjs`. It serves GraphQL, uploads, file delivery and websockets.
- `admin`: nginx serves the Admin app and forwards `/api/*` to the api, so the Admin and the API
  share one domain.

| File | Copy to | Purpose |
|------|---------|---------|
| `pushDev.yml` / `pushStaging.yml` / `pushProd.yml` | `.github/workflows/` | On push to `dev` / `staging` / `prod`: build + push `api` and `admin` images tagged per environment |
| `pullRequest.yml` | `.github/workflows/` | On PRs: static analysis + a build-only smoke check (standalone PRs create no infrastructure, so there is no per-PR environment to deploy or destroy — hence no "pull request closed" workflow) |

## The model

```
git push  →  GitHub Actions  →  docker build (runs `webiny build` inside)  →  push image to GHCR  →  platform pulls + runs
```

The image is the whole deploy artifact — the server never runs `yarn install` or `webiny build`.

## Registry

These examples push to the **GitHub Container Registry** (`ghcr.io`) using the automatic
`GITHUB_TOKEN` (note `permissions: packages: write`) — no extra secret needed. Images land at
`ghcr.io/<owner>/<repo>/api:<env>` and `.../admin:<env>`. To pull them from your host, either make the
package public or give the host a token with `read:packages`. Swap in Docker Hub / ECR / etc. by
changing the `registry` + `tags`.

## Configuration

**No GitHub secrets.** Neither image contains a URL or a secret, so one build runs in every
environment. The Admin calls the API at `/api` on its own domain. When the API has a domain of its
own instead, build the Admin with `--build-arg WEBINY_ADMIN_API_URL=https://api.example.com`, and
the API then has to allow the Admin's origin (CORS).

The Admin image sends `/api/*` to `WEBINY_API_UPSTREAM` (default `http://api:3002`, the api service in
`compose.yml`). Set it on the Admin container when the api runs somewhere else.

**Runtime env — set on your container platform, not in CI.** The API reads these when it starts, so
the API image built and tested in one environment runs unchanged in the others:

- `WEBINY_API_URL` (required) — the public API URL. Used for file URLs and upload URLs. Behind the
  Admin image this is the Admin's address plus `/api`, for example `https://cms.example.com/api`.
- `WEBINY_ADMIN_URL` (optional) — the public Admin URL, handed to websites by the starter-kit configs.
- Uploaded files (one of the two is required):
  - `WEBINY_LOCAL_STORAGE_PATH`: a folder on a persistent volume. Only when every API process runs on
    one machine.
  - An S3-compatible bucket (AWS S3, Cloudflare R2, Backblaze B2, Garage, SeaweedFS...), which API
    processes on any number of machines can share. Put `<Infra.FileStorage.S3 bucket="..." />` (from
    `webiny/extensions`) in `webiny.config.tsx` instead of `<Infra.FileStorage.Disk />`. At runtime: `WEBINY_S3_BUCKET`,
    `WEBINY_S3_REGION` (`"auto"` for R2; defaults to `AWS_REGION`), `WEBINY_S3_ENDPOINT` (unset for
    AWS S3), `WEBINY_S3_FORCE_PATH_STYLE` (`true` for most self-hosted services), `WEBINY_S3_PREFIX`
    (optional, to share a bucket), and `WEBINY_S3_ACCESS_KEY_ID` + `WEBINY_S3_SECRET_ACCESS_KEY`
    (unset to use the AWS SDK's default credentials, e.g. an instance or task role). Uploads still
    go through the API, so the bucket needs no CORS rules.
- `WEBINY_UPLOAD_SECRET` (required) — signs upload tokens.
- `WEBINY_SELF_HOSTED_AUTH_SECRET` (required) — signs login tokens.
- `WEBINY_ENCRYPTION_PASSPHRASE` (required) and `WEBINY_ENCRYPTION_SALT` (optional) — the encryption
  key. A standalone API always encrypts.
- `WEBINY_HASHING_PEPPER` (required) — folded into every password and API-key hash.
- Database — SQLite: `WEBINY_SQL_FILENAME` (on a persistent volume), **or** Postgres: `WEBINY_PG_HOST`,
  `WEBINY_PG_PORT`, `WEBINY_PG_USER`, `WEBINY_PG_PASSWORD`, `WEBINY_PG_DATABASE`, or all five in
  `WEBINY_PG_CONNECTION_STRING`. Optional Postgres settings, each left to node-postgres' default when
  unset:
  - TLS: `WEBINY_PG_SSL` (`true`), `WEBINY_PG_SSL_CA`, `WEBINY_PG_SSL_CERT`, `WEBINY_PG_SSL_KEY`,
    `WEBINY_PG_SSL_REJECT_UNAUTHORIZED`. Set TLS here or in `WEBINY_PG_CONNECTION_STRING`, not both:
    the API refuses to connect when both are set.
  - Timeouts, in ms: `WEBINY_PG_CONNECTION_TIMEOUT_MILLIS`, `WEBINY_PG_STATEMENT_TIMEOUT`,
    `WEBINY_PG_QUERY_TIMEOUT`, `WEBINY_PG_IDLE_IN_TRANSACTION_SESSION_TIMEOUT`.
  - TCP keep-alive: `WEBINY_PG_KEEP_ALIVE` (`true`), `WEBINY_PG_KEEP_ALIVE_INITIAL_DELAY_MILLIS`.
  - `WEBINY_PG_POOL_MAX` (connections per API process), `WEBINY_PG_POOL_MIN` (connections kept open
    when idle, default 2, 0 closes them all), `WEBINY_PG_RETRY_MS` (how long a read or transaction
    that lost its connection is retried, default 15000, 0 turns retries off),
    `WEBINY_PG_VERSION` (the server's version, such as `18.0`, so the API doesn't ask for it),
    `WEBINY_PG_APPLICATION_NAME`, `WEBINY_PG_OPTIONS`, `WEBINY_PG_PARSE_INPUT_DATES_AS_UTC`.
- `WEBINY_PROJECT_ID`, `WEBINY_PROJECT_API_KEY` — WCP license.
- `WEBINY_REDIS_URL` (optional, `redis://` or `rediss://`) — a Redis or Valkey server that carries
  websocket messages between API processes. Required when more than one API process runs: without
  it, a message reaches only the browsers connected to the process that sent it. One process needs
  nothing.
- `WEBINY_KEEP_ALIVE_TIMEOUT_MS` (optional, default 65000) — how long an idle HTTP connection stays
  open. Set it above the idle timeout of the load balancer or proxy in front of the API; below it,
  the proxy now and then reuses a connection the API is closing and answers 502. The default is
  above the 60 s of an AWS Application Load Balancer.

Keep the passphrase, salt and pepper stable and backed up. Changing the passphrase or salt makes
encrypted data unreadable; changing the pepper stops every existing password from verifying.

Optional, with defaults that suit most projects:

- `WEBINY_API_MAX_REQUEST_BODY_BYTES` (default 134217728, 128 MiB) — the largest request body the API
  accepts; a larger one gets 413. The API holds a whole body in memory, so this caps the memory one
  request can take. Keep it above 100 MiB for the SDK's uploads (single files up to 100 MB).
- `WEBINY_API_LOG_LEVEL` (default `info`) — `trace`, `debug`, `info`, `warn`, `error` or `fatal`.
- `WEBINY_RECORD_LOCK_TIMEOUT` (default 60, in **seconds**, at least 30) — how long a record lock
  lasts without activity.
- `WEBINY_TRASH_BIN_RETENTION_PERIOD_DAYS` (default 90) — how long deleted entries stay in the trash
  bin.
- `WEBINY_API_OPENAI_API_KEY`, `WEBINY_API_ANTHROPIC_API_KEY`, `WEBINY_API_GOOGLE_API_KEY`,
  `WEBINY_API_OPENROUTER_API_KEY` — keys for the AI features, used when an extension doesn't pass its
  own.

The API refuses to start, and names the variables, when a required one is missing or blank. No
secret is baked into the image: the values in `webiny.config.tsx` are only used by `webiny watch` and
`webiny serve`.

## Deploying (the last step)

Each push workflow ends with a commented, platform-specific "tell the platform to pull the new image"
step — ECS/Fargate, Cloud Run, Fly.io, Kubernetes. Uncomment and adapt the one for your platform, or
let a platform that watches the registry (Render, Railway, …) pull automatically.

## Notes from real deploys

- **Memory**: the API is not tiny — give the container **≥ 512 MB (1 GB is comfortable)**. Under ~256 MB
  it swaps and requests crawl.
- **SQLite vs Postgres**: SQLite on a **persistent volume** is the simplest single-node setup (data +
  uploads survive restarts, but a volume pins you to one machine). For multiple instances / HA, use
  **Postgres** (shared) — no volume needed for the database.
- **One machine**: `docker compose up --build` in the project runs the Admin, the API and (on
  Postgres) the database, with data on Docker volumes. Open http://localhost:8080, or set
  `WEBINY_PUBLIC_URL` in `.env` to the public address and put a TLS proxy in front of port 8080.
