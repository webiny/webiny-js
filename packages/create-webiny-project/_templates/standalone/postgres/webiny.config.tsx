import React from "react";
import { Infra } from "webiny/extensions";
import { Api } from "webiny/extensions";
import { SelfHostedAuth } from "@webiny/self-hosted-auth";
import { SelfHostedAuthSql } from "@webiny/self-hosted-auth-sql/project";

/**
 * Standalone hosting-type project extensions. No AWS, no Pulumi, no `deploy` — a single
 * long-running Node HTTP server backed by SQL storage. Run it with `yarn webiny watch`.
 */
export const Extensions = () => {
    return (
        <>
            {/* SQL database: Postgres. The database also brings the Postgres CMS storage and the
                folder catalog.
                Under `webiny watch`, PGlite (Postgres compiled to WebAssembly) runs next to the api,
                so local development needs nothing installed. Its data is kept in `dataDir`. To use a
                Postgres server locally too, remove the <Infra.IsLocalDev> block and the
                <Infra.IsNotLocalDev> wrapper. */}
            <Infra.IsLocalDev>
                <Infra.Core.Pglite dataDir="./.webiny/postgres" />
            </Infra.IsLocalDev>

            {/* A build and `webiny serve` connect to a Postgres server. Connection params come from
                the WEBINY_PG_* env vars (see `.env`); set `ssl` when connecting to a managed Postgres
                that requires it. */}
            <Infra.IsNotLocalDev>
                <Infra.Core.Postgres
                    host={process.env.WEBINY_PG_HOST || "localhost"}
                    port={Number(process.env.WEBINY_PG_PORT) || 5432}
                    user={process.env.WEBINY_PG_USER || "postgres"}
                    password={process.env.WEBINY_PG_PASSWORD || "postgres"}
                    database={process.env.WEBINY_PG_DATABASE || "webiny"}
                />
            </Infra.IsNotLocalDev>

            {/* Local file storage for uploaded files. The path resolves against the project root,
                so uploads persist across rebuilds. */}
            <Infra.FileStorage.Disk
                path={process.env.WEBINY_LOCAL_STORAGE_PATH || "./.webiny/storage"}
            />

            {/* Auth: built-in self-hosted IdP (login screen + JWT), with its logins stored in the
                SQL database. Its JWT signing secret is WEBINY_SELF_HOSTED_AUTH_SECRET, read from the
                environment. */}
            <SelfHostedAuth />
            <SelfHostedAuthSql />
            {/* Mail: SMTP, set in Settings > Mailer. To set it in code, pass host, port, user,
                password and from. For Resend, SendGrid or Amazon SES, run
                `yarn webiny extension mailer/resend` (or mailer/sendgrid, mailer/ses) and remove
                <Api.Mailer.Smtp />. */}
            <Api.Mailer.Smtp />
        </>
    );
};
