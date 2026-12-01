import React from "react";
import { Infra } from "webiny/extensions";
import { Api } from "webiny/extensions";
import { SelfHostedAuth } from "@webiny/self-hosted-auth";
import { HeadlessCmsPg } from "@webiny/api-headless-cms-pg/project";
import { AcoPg } from "@webiny/api-aco-pg/project";

/**
 * Standalone hosting-type project extensions. No AWS, no Pulumi, no `deploy` — a single
 * long-running Node HTTP server backed by SQL storage. Run it with `yarn webiny watch`.
 */
export const Extensions = () => {
    return (
        <>
            {/* Database: PGlite (Postgres compiled to WebAssembly), which `webiny watch` starts next to the api — nothing to
                install. Data is kept in `dataDir` (relative to the project root), so it survives
                restarts. For production, switch to <Infra.Postgres ... /> pointing at a real Postgres
                server. */}
            <Infra.Pglite dataDir="./.webiny/postgres" />

            {/* Content on Postgres: the CMS storage (entries in a jsonb table with a typed search
                table), and folder-level permissions in a folder catalog. */}
            <HeadlessCmsPg />
            <AcoPg />

            {/* Local file storage (uploaded files) + upload signing secret. Storage path resolves
                against the project root, so uploads persist across rebuilds. */}
            <Infra.FileStorage.Disk
                path={process.env.WEBINY_LOCAL_STORAGE_PATH || "./.webiny/storage"}
                uploadSecret={process.env.WEBINY_UPLOAD_SECRET || "dev-only-insecure-upload-secret"}
            />

            {/* Auth: built-in self-hosted IdP (login screen + JWT). Back the secret with any env var. */}
            <SelfHostedAuth
                signingSecret={
                    process.env.WEBINY_SELF_HOSTED_AUTH_SECRET || "dev-only-insecure-secret"
                }
            />
            {/* Mail: SMTP, set in Settings > Mailer. To set it in code, pass host, port, user,
                password and from. For Resend, SendGrid or Amazon SES, run
                `yarn webiny extension mailer/resend` (or mailer/sendgrid, mailer/ses) and remove
                <Api.Mailer.Smtp />. */}
            <Api.Mailer.Smtp />
        </>
    );
};
