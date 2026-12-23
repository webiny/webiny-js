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
            {/* Postgres in your own Supabase project. The server connects through the project's
                shared pooler, with TLS verified against Supabase's root CA: requests as the app
                role, and the schema setup it runs when it starts as the migrator role, which owns
                the `webiny` schema. The database also brings the Postgres CMS storage and the
                folder catalog. The same component, with the same settings, as on AWS.

                Before you start the project, set up the database once, as `postgres`, in the
                Dashboard's SQL editor: run `node_modules/@webiny/supabase/infra/supabase-roles.sql`,
                with your two role passwords filled in. Then set the four variables below, for
                example in `.env`, which git ignores. */}
            <Infra.Core.Supabase
                poolerHost={process.env.SUPABASE_POOLER_HOST || ""}
                projectRef={process.env.SUPABASE_PROJECT_REF || ""}
                appPassword={process.env.SUPABASE_APP_PASSWORD || ""}
                migratorPassword={process.env.SUPABASE_MIGRATOR_PASSWORD || ""}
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
