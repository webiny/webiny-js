import React from "react";
import { Admin } from "webiny/extensions";
import { Infra } from "webiny/extensions";
import { SelfHostedAuth } from "@webiny/self-hosted-auth";
import { HeadlessCmsPg } from "@webiny/api-headless-cms-pg/project";
import { AcoPg } from "@webiny/api-aco-pg/project";

/**
 * Standalone-only extensions, rendered by webiny.config.tsx when WEBINY_HOSTING_TYPE === "standalone".
 * No Pulumi / no AWS infra here.
 */
export const StandaloneExtensions = () => {
    return (
        <>
            {/* SQL database, picked by WEBINY_DB:
                - unset: SQLite file (default)
                - "pglite": PGlite (Postgres compiled to WebAssembly), which `webiny watch` starts next to
                  the api, nothing to install
                - "postgres": a Postgres server you run, configured with WEBINY_PG_*
                Relative paths resolve against the project root (not the disposable app
                workspace), so data persists across builds/watch restarts. */}
            {process.env.WEBINY_DB === "pglite" ? (
                <Infra.Pglite
                    dataDir={process.env.WEBINY_PGLITE_DIR || "./.webiny/postgres"}
                    // Unset: the first free port from 54320. Passed only when set, as an
                    // undefined prop reaches the extension as null and fails validation.
                    {...(process.env.WEBINY_PGLITE_PORT
                        ? { port: Number(process.env.WEBINY_PGLITE_PORT) }
                        : {})}
                />
            ) : process.env.WEBINY_DB === "postgres" ? (
                <Infra.Postgres
                    host={process.env.WEBINY_PG_HOST || "localhost"}
                    port={Number(process.env.WEBINY_PG_PORT) || 5432}
                    user={process.env.WEBINY_PG_USER || "postgres"}
                    password={process.env.WEBINY_PG_PASSWORD || "webiny"}
                    database={process.env.WEBINY_PG_DATABASE || "webiny"}
                />
            ) : (
                <Infra.Sqlite
                    filename={process.env.WEBINY_SQL_FILENAME || "./.webiny/server.sqlite"}
                />
            )}

            {/* An extra storage tenants can be placed on, opt-in with WEBINY_PGLITE_STORAGE=1: a
                second PGlite that `webiny watch` starts next to the default database, so root runs
                on SQLite (or whichever database is picked above) and tenants on Postgres. */}
            {process.env.WEBINY_PGLITE_STORAGE === "1" ? (
                <Infra.TenantStorage.Pglite
                    id="local-pg"
                    label="Local Postgres"
                    dataDir="./.webiny/pglite-tenants"
                />
            ) : null}

            {/* On Postgres (and PGlite), content needs the Postgres CMS storage and the folder
                catalog; SQLite has its own CMS built in. Tenants on a Postgres extra storage need
                them too: they register only for tenants on a Postgres storage. */}
            {process.env.WEBINY_DB === "pglite" ||
            process.env.WEBINY_DB === "postgres" ||
            process.env.WEBINY_PGLITE_STORAGE === "1" ? (
                <>
                    <HeadlessCmsPg />
                    <AcoPg />
                </>
            ) : null}

            {/* Local file storage (uploaded files) + upload signing secret. Storage path resolves like
                the SQLite file — against the project root — so uploads persist across rebuilds. */}
            <Infra.FileStorage.Disk
                path={process.env.WEBINY_LOCAL_STORAGE_PATH || "./.webiny/storage"}
                uploadSecret={process.env.WEBINY_UPLOAD_SECRET || "dev-only-insecure-upload-secret"}
            />

            {/* The API's public origin. AWS derives this from stack output; the server has none, so it
                is configured here (build-time env is fine — this is config, not api runtime code) and
                consumed via BuildParams. Admin.ApiUrl points the admin bundle at it; Infra.ApiUrl tells
                the API its own origin (used for the file-upload URL + file srcPrefix).
                `Infra.AdminUrl` tells it where the admin app is served from (handed to websites, e.g.
                the Next.js starter kit). */}
            <Admin.ApiUrl url={process.env.WEBINY_API_URL || "http://localhost:3002"} />
            <Infra.ApiUrl url={process.env.WEBINY_API_URL || "http://localhost:3002"} />
            <Infra.AdminUrl url={process.env.WEBINY_ADMIN_URL || "http://localhost:3001"} />

            {/* NOT required — shown here for visibility/demo only. By default the admin derives the
                WebSocket URL from the API URL (same origin, http -> ws), which is what the server
                flavour needs. Set this only when WebSockets are served from a different origin. */}
            <Admin.WebsocketsUrl
                url={process.env.WEBINY_ADMIN_WS_API_URL || "ws://localhost:3002"}
            />

            {/* Encryption and the hashing pepper are always on in a standalone API, which refuses to
                start without WEBINY_ENCRYPTION_PASSPHRASE and WEBINY_HASHING_PEPPER. These set them
                for `webiny watch` / `webiny serve`; a deployed API reads both from its environment.
                Same dev values as the AWS config. */}
            <Infra.Crypto.Encryption
                passphrase={process.env.WEBINY_ENCRYPTION_PASSPHRASE || "my-passphrase"}
            />
            <Infra.Crypto.Hashing
                pepper={process.env.WEBINY_HASHING_PEPPER || "my-hashing-pepper"}
            />

            {/* Auth: built-in self-hosted IdP (login screen + JWT). */}
            <SelfHostedAuth
                signingSecret={
                    process.env.WEBINY_SELF_HOSTED_AUTH_SECRET || "dev-only-insecure-secret"
                }
            />
        </>
    );
};
