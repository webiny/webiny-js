import crypto from "node:crypto";
import fs from "fs-extra";
import path from "path";

/**
 * The secrets a standalone API refuses to start without (the signing secret only while the config
 * has `<SelfHostedAuth />`, which the template does). None of them is in webiny.config: the API
 * reads them from its environment, and `webiny watch` / `webiny serve` load the project's `.env`.
 */
const SECRET_ENV_VARS = [
    "WEBINY_UPLOAD_SECRET",
    "WEBINY_SELF_HOSTED_AUTH_SECRET",
    "WEBINY_ENCRYPTION_PASSPHRASE",
    "WEBINY_HASHING_PEPPER"
];

/**
 * Writes a random value for each secret into the project's `.env`, so a new project runs locally
 * with no setup and no two projects share a secret. A secret `.env` already sets is left alone.
 *
 * `.env` is gitignored by the base template. A deployed API needs its own values in its environment.
 */
export const writeLocalSecrets = (projectRootFolderPath: string): void => {
    const envFilePath = path.join(projectRootFolderPath, ".env");
    const existing = fs.existsSync(envFilePath) ? fs.readFileSync(envFilePath, "utf8") : "";

    const missing = SECRET_ENV_VARS.filter(name => !new RegExp(`^${name}=`, "m").test(existing));
    if (missing.length === 0) {
        return;
    }

    const block = [
        "# Secrets for `webiny watch` and `webiny serve`, generated for this project. Keep them",
        "# stable: a new passphrase makes encrypted data unreadable, a new pepper stops existing",
        "# passwords from verifying. A deployed API reads its own values from its environment.",
        "# WEBINY_SELF_HOSTED_AUTH_SECRET is read only while webiny.config has <SelfHostedAuth />.",
        ...missing.map(name => `${name}=${crypto.randomBytes(32).toString("base64url")}`)
    ].join("\n");

    const prefix = existing ? `${existing.trimEnd()}\n\n` : "";
    // Owner-only when the file is created here. An existing `.env` keeps its mode.
    fs.writeFileSync(envFilePath, `${prefix}${block}\n`, { mode: 0o600 });
};
