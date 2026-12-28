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
            {/* Postgres in your own PlanetScale database. The server's requests go through the
                branch's PgBouncer as the app role, and the schema setup it runs when it starts
                straight to the database as the migrator role, which owns the `webiny` schema, both
                with TLS verified against Node.js's own roots. The database also brings the Postgres
                CMS storage and the folder catalog. The same component, with the same settings, as
                on AWS.

                Before you start the project, set up the database once, as its default `postgres`
                role, on port 5432 (e.g. with psql): run
                `node_modules/@webiny/planetscale/infra/planetscale-roles.sql`, with your two role
                passwords filled in. Set the branch's PgBouncer `max_db_connections` to 15 on the
                dashboard or with `pscale branch resize`. Then set the four variables below, for
                example in `.env`, which git ignores. */}
            <Infra.Core.PlanetScale
                host={process.env.PLANETSCALE_HOST || ""}
                branchId={process.env.PLANETSCALE_BRANCH_ID || ""}
                appPassword={process.env.PLANETSCALE_APP_PASSWORD || ""}
                migratorPassword={process.env.PLANETSCALE_MIGRATOR_PASSWORD || ""}
            />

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
