import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { LOCAL_SECRET_ENV_VARS } from "./localSecretEnvVars.js";

const HEADER = [
    "# Secrets for `webiny watch`, generated because .env had none. Keep them stable: a new",
    "# passphrase makes encrypted data unreadable, a new pepper stops existing passwords from",
    "# verifying. A deployed API reads its own values from its environment."
];

/*
 * Only `webiny watch` writes these. `webiny serve` must not: a deployed API keeps its own values,
 * and a new passphrase or pepper breaks existing encrypted data and logins.
 */
export class LocalSecretsFile {
    private readonly envFilePath: string;

    constructor(
        projectRootFolderPath: string,
        private readonly env: NodeJS.ProcessEnv = process.env
    ) {
        this.envFilePath = path.join(projectRootFolderPath, ".env");
    }

    writeMissing(): string[] {
        const missing = LOCAL_SECRET_ENV_VARS.filter(name => !this.env[name]);
        if (missing.length === 0) {
            return [];
        }

        const assignments = missing.map(name => this.assignRandomValue(name));
        const block = [...HEADER, ...assignments].join("\n");

        // Appended, so the developer's own lines stay as they are. Owner-only when created here.
        fs.appendFileSync(this.envFilePath, `${this.separator()}${block}\n`, { mode: 0o600 });

        return missing;
    }

    // `.env` was loaded before any command ran, and the api process copies `env` when it spawns.
    private assignRandomValue(name: string): string {
        const value = crypto.randomBytes(32).toString("base64url");
        this.env[name] = value;
        return `${name}=${value}`;
    }

    private separator(): string {
        if (!fs.existsSync(this.envFilePath)) {
            return "";
        }
        const existing = fs.readFileSync(this.envFilePath, "utf8");
        if (existing === "") {
            return "";
        }
        return existing.endsWith("\n") ? "\n" : "\n\n";
    }
}
