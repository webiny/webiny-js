import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/*
 * The secrets a standalone API refuses to start without (the signing secret only while the config
 * has `<SelfHostedAuth />`). None of them is in webiny.config: the API reads them from its
 * environment. create-webiny-project keeps its own copy of this list, because importing this package
 * would make `npx create-webiny-project` install PGlite and the CLI. A test keeps the two equal.
 */
export const LOCAL_SECRET_ENV_VARS = [
    "WEBINY_UPLOAD_SECRET",
    "WEBINY_SELF_HOSTED_AUTH_SECRET",
    "WEBINY_ENCRYPTION_PASSPHRASE",
    "WEBINY_HASHING_PEPPER"
];

/**
 * For `webiny watch` only. Writes a random value into the project's `.env` for each secret that
 * neither `.env` nor the environment sets, and puts it in `env` too: `.env` was loaded before any
 * command ran, and the api process copies `env` when it starts.
 *
 * Never for `webiny serve` or a build. A deployed API keeps its own values, and a new passphrase or
 * pepper makes encrypted data unreadable and stops existing passwords from verifying.
 *
 * Returns the names it wrote.
 */
export const writeMissingLocalSecrets = (
    projectRootFolderPath: string,
    env: NodeJS.ProcessEnv = process.env
): string[] => {
    const envFilePath = path.join(projectRootFolderPath, ".env");
    const existing = fs.existsSync(envFilePath) ? fs.readFileSync(envFilePath, "utf8") : "";

    const missing = LOCAL_SECRET_ENV_VARS.filter(name => {
        const inFile = new RegExp(`^${name}=`, "m").test(existing);
        return !inFile && !env[name];
    });
    if (missing.length === 0) {
        return [];
    }

    const values = missing.map(name => [name, crypto.randomBytes(32).toString("base64url")]);
    const block = [
        "# Secrets for `webiny watch`, generated because .env had none. Keep them stable: a new",
        "# passphrase makes encrypted data unreadable, a new pepper stops existing passwords from",
        "# verifying. A deployed API reads its own values from its environment.",
        ...values.map(([name, value]) => `${name}=${value}`)
    ].join("\n");

    const prefix = existing ? `${existing.trimEnd()}\n\n` : "";
    // Owner-only when the file is created here. An existing `.env` keeps its mode.
    fs.writeFileSync(envFilePath, `${prefix}${block}\n`, { mode: 0o600 });

    for (const [name, value] of values) {
        env[name] = value;
    }

    return missing;
};
