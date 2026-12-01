import React from "react";
import { Infra } from "webiny/extensions";
import { Api } from "webiny/extensions";
import { SelfHostedAuth } from "@webiny/self-hosted-auth";

/**
 * Standalone hosting-type project extensions. No AWS, no Pulumi, no `deploy` — a single
 * long-running Node HTTP server backed by SQL storage. Run it with `yarn webiny watch`.
 */
export const Extensions = () => {
    return (
        <>
            {/* SQL database. Relative paths resolve against the project root (not the disposable app
                workspace), so data persists across builds / watch restarts. */}
            <Infra.Sqlite filename={process.env.WEBINY_SQL_FILENAME || "./.webiny/server.sqlite"} />

            {/* Local file storage (uploaded files) + upload signing secret. Storage path resolves like
                the SQLite file — against the project root — so uploads persist across rebuilds. */}
            <Infra.FileStorage.Disk
                path={process.env.WEBINY_LOCAL_STORAGE_PATH || "./.webiny/storage"}
                uploadSecret={process.env.WEBINY_UPLOAD_SECRET || "dev-only-insecure-upload-secret"}
            />

            {/* Encryption and the hashing pepper are always on in a standalone API, which refuses to
                start without WEBINY_ENCRYPTION_PASSPHRASE and WEBINY_HASHING_PEPPER. The values below
                are dev defaults for `webiny watch` / `webiny serve`; a deployed API reads both from
                its environment. Keep them stable: changing them makes encrypted data unreadable and
                stops existing passwords from verifying. */}
            <Infra.Crypto.Encryption
                passphrase={
                    process.env.WEBINY_ENCRYPTION_PASSPHRASE ||
                    "dev-only-insecure-encryption-passphrase"
                }
            />
            <Infra.Crypto.Hashing
                pepper={process.env.WEBINY_HASHING_PEPPER || "dev-only-insecure-hashing-pepper"}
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
