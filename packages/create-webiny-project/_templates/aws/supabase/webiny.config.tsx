import React from "react";
import { Infra } from "webiny/extensions";
import { Api } from "webiny/extensions";
import { Cognito } from "@webiny/cognito";

export const Extensions = () => {
    return (
        <>
            {/* Best in the AWS region of your Supabase project: every API request reaches the
                database over the internet. */}
            <Infra.Aws.DefaultRegion name={"{REGION}"} />

            {/* Postgres in your own Supabase project: Webiny creates no database and needs no VPC.
                The API's functions connect through the project's shared pooler, with TLS verified
                against Supabase's root CA. The database also brings the Postgres CMS storage and
                the folder catalog.

                Before the first deploy, set up the database once, as `postgres`, in the Dashboard's
                SQL editor: run `node_modules/@webiny/supabase/infra/supabase-roles.sql`, with your
                two role passwords filled in. Then set the four variables below, for example in
                `.env`, which git ignores. Don't name them `WEBINY_*`: the deploy copies every
                `WEBINY_*` variable into the API functions' env, where anyone who can view the
                functions would read the passwords. */}
            <Infra.Core.Supabase
                poolerHost={process.env.SUPABASE_POOLER_HOST || ""}
                projectRef={process.env.SUPABASE_PROJECT_REF || ""}
                appPassword={process.env.SUPABASE_APP_PASSWORD || ""}
                migratorPassword={process.env.SUPABASE_MIGRATOR_PASSWORD || ""}
            />

            {/* Encryption MUST always be configured for production environments. */}
            <Infra.Env.IsProd>
                <Infra.Crypto.Encryption
                    passphrase={process.env.WEBINY_ENCRYPTION_PASSPHRASE || ""}
                />
            </Infra.Env.IsProd>
            <Cognito />
            {/* Mail: SMTP, set in Settings > Mailer. To set it in code, pass host, port, user,
                password and from. For Resend, SendGrid or Amazon SES, run
                `yarn webiny extension mailer/resend` (or mailer/sendgrid, mailer/ses) and remove
                <Api.Mailer.Smtp />. */}
            <Api.Mailer.Smtp />
        </>
    );
};
