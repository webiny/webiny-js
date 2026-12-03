import React from "react";
import { Infra } from "webiny/extensions";
import { Api } from "webiny/extensions";
import { SelfHostedAuth } from "@webiny/self-hosted-auth";
import { SelfHostedAuthSql } from "@webiny/self-hosted-auth-sql/project";
import { HeadlessCmsPg } from "@webiny/api-headless-cms-pg/project";
import { AcoPg } from "@webiny/api-aco-pg/project";

/**
 * Standalone hosting-type project extensions. No AWS, no Pulumi, no `deploy` — a single
 * long-running Node HTTP server backed by SQL storage. Run it with `yarn webiny watch`.
 */
export const Extensions = () => {
    return (
        <>
            {/* SQL database — connect to a Postgres server. Connection params come from the WEBINY_PG_*
                env vars (see `.env`); set `ssl` when connecting to a managed Postgres that requires it. */}
            <Infra.Postgres
                host={process.env.WEBINY_PG_HOST || "localhost"}
                port={Number(process.env.WEBINY_PG_PORT) || 5432}
                user={process.env.WEBINY_PG_USER || "postgres"}
                password={process.env.WEBINY_PG_PASSWORD || "postgres"}
                database={process.env.WEBINY_PG_DATABASE || "webiny"}
            />

            {/* Content on Postgres: the CMS storage (entries in a jsonb table with a typed search
                table), and folder-level permissions in a folder catalog. */}
            <HeadlessCmsPg />
            <AcoPg />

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
