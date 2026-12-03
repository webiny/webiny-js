import { PublicUrl } from "@webiny/api-core/features/publicUrls/index.js";
import type { StandaloneConfig } from "./abstractions.js";

type Env = Record<string, string | undefined>;

/**
 * The variables read into this config: the settings only a standalone API has. Variables a package
 * also reads on AWS (storage, database, request body limit, log level, ...) stay in that package.
 */
const ENV = {
    apiUrl: "WEBINY_API_URL",
    adminUrl: "WEBINY_ADMIN_URL",
    uploadSecret: "WEBINY_UPLOAD_SECRET",
    encryptionPassphrase: "WEBINY_ENCRYPTION_PASSPHRASE",
    encryptionSalt: "WEBINY_ENCRYPTION_SALT",
    hashingPepper: "WEBINY_HASHING_PEPPER",
    redisUrl: "WEBINY_REDIS_URL",
    keepAliveTimeout: "WEBINY_KEEP_ALIVE_TIMEOUT_MS"
} as const;

function read(env: Env, name: string): string {
    return env[name]?.trim() ?? "";
}

/**
 * Secrets are used exactly as given: trimming would change the derived key or signature, so a value
 * with surrounding whitespace would no longer match what was encrypted, hashed or signed with it.
 * A blank value counts as unset.
 */
function readSecret(env: Env, name: string): string {
    const value = env[name] ?? "";
    return value.trim() ? value : "";
}

/**
 * The standalone API's settings, read from env. `fromEnv` throws one error naming every missing or
 * invalid variable, so a misconfigured container fails at boot instead of on the first upload or login.
 *
 * Nothing falls back to a default. `webiny watch` and `webiny serve` set the URLs when they spawn
 * the api, take the file storage settings from `<Infra.FileStorage.*>` in webiny.config, and read
 * the secrets from the project's `.env`. The secrets are never in webiny.config. A deployed
 * container must set all of them in its environment.
 */
export class EnvStandaloneConfig implements StandaloneConfig.Interface {
    private constructor(
        readonly apiUrl: PublicUrl,
        readonly adminUrl: PublicUrl,
        readonly fileStorage: StandaloneConfig.Interface["fileStorage"],
        readonly encryption: StandaloneConfig.Interface["encryption"],
        readonly hashing: StandaloneConfig.Interface["hashing"],
        readonly redisUrl: string | undefined,
        readonly keepAliveTimeoutMs: number | undefined
    ) {}

    static fromEnv(env: Env): EnvStandaloneConfig {
        const problems: string[] = [];

        const apiUrlValue = read(env, ENV.apiUrl);
        const apiUrl = PublicUrl.from(apiUrlValue);
        if (!apiUrlValue) {
            problems.push(`${ENV.apiUrl} is not set.`);
        } else if (!apiUrl.isKnown()) {
            problems.push(`${ENV.apiUrl} is not an absolute http(s) URL: "${apiUrlValue}".`);
        }

        const adminUrlValue = read(env, ENV.adminUrl);
        const adminUrl = PublicUrl.from(adminUrlValue);
        if (adminUrlValue && !adminUrl.isKnown()) {
            problems.push(`${ENV.adminUrl} is not an absolute http(s) URL: "${adminUrlValue}".`);
        }

        const uploadSecret = readSecret(env, ENV.uploadSecret);
        if (!uploadSecret) {
            problems.push(`${ENV.uploadSecret} is not set.`);
        }

        /*
         * Always required: a standalone project always encrypts and always peppers its hashes. There is
         * no deploy step that could check this for production, so it is checked here for every start.
         */
        const encryptionPassphrase = readSecret(env, ENV.encryptionPassphrase);
        if (!encryptionPassphrase) {
            problems.push(`${ENV.encryptionPassphrase} is not set.`);
        }

        const hashingPepper = readSecret(env, ENV.hashingPepper);
        if (!hashingPepper) {
            problems.push(`${ENV.hashingPepper} is not set.`);
        }

        // The value may hold a password, so the error does not repeat it.
        const redisUrl = read(env, ENV.redisUrl);
        if (redisUrl && !/^rediss?:\/\//.test(redisUrl)) {
            problems.push(`${ENV.redisUrl} must start with redis:// or rediss://.`);
        }

        // Unset leaves the timeout to the server's default (65 s, in `createServerHandler`).
        const keepAliveTimeoutValue = read(env, ENV.keepAliveTimeout);
        const keepAliveTimeoutMs = keepAliveTimeoutValue
            ? Number(keepAliveTimeoutValue)
            : undefined;
        if (
            keepAliveTimeoutMs !== undefined &&
            (!Number.isInteger(keepAliveTimeoutMs) || keepAliveTimeoutMs <= 0)
        ) {
            problems.push(
                `${ENV.keepAliveTimeout} must be a positive whole number of milliseconds: "${keepAliveTimeoutValue}".`
            );
        }

        if (problems.length > 0) {
            const message = [
                "The standalone API is missing required configuration:",
                ...problems
            ].join("\n  ");
            // Not part of the list above: it says where to fix it, not what is wrong.
            const hint =
                "Set them in the environment. For `webiny watch` and `webiny serve`, the project's .env file is read.";
            throw new Error(`${message}\n${hint}`);
        }

        const encryptionSalt = readSecret(env, ENV.encryptionSalt);

        return new EnvStandaloneConfig(
            apiUrl,
            adminUrl,
            { uploadSecret },
            { passphrase: encryptionPassphrase, salt: encryptionSalt },
            { pepper: hashingPepper },
            redisUrl || undefined,
            keepAliveTimeoutMs
        );
    }
}
