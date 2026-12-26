import React from "react";
import { Infra } from "webiny/extensions";
import { Api } from "webiny/extensions";
import { Cognito } from "@webiny/cognito";

export const Extensions = () => {
    return (
        <>
            {/* Best in the AWS region of your PlanetScale database: every API request reaches the
                database over the internet. */}
            <Infra.Aws.DefaultRegion name={"{REGION}"} />

            {/* Postgres in your own PlanetScale database: Webiny creates no database and needs no
                VPC. The API's functions connect through the branch's PgBouncer, the schema setup
                straight to the database, both with TLS verified against Node.js's own roots. The
                database also brings the Postgres CMS storage and the folder catalog.

                Before the first deploy, set up the database once, as its default `postgres` role,
                on port 5432 (e.g. with psql): run
                `node_modules/@webiny/planetscale/infra/planetscale-roles.sql`, with your two role
                passwords filled in. Set the branch's PgBouncer `max_db_connections` to 15 on the
                dashboard or with `pscale branch resize`. Then set the four variables below, for
                example in `.env`, which git ignores. Don't name them `WEBINY_*`: the deploy copies
                every `WEBINY_*` variable into the API functions' env, where anyone who can view the
                functions would read the passwords. */}
            <Infra.Core.PlanetScale
                host={process.env.PLANETSCALE_HOST || ""}
                branchId={process.env.PLANETSCALE_BRANCH_ID || ""}
                appPassword={process.env.PLANETSCALE_APP_PASSWORD || ""}
                migratorPassword={process.env.PLANETSCALE_MIGRATOR_PASSWORD || ""}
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
