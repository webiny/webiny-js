import { EnvHostingConfig } from "@webiny/api-composition-core";
import { EnvSettings } from "@webiny/api-composition-core";
import type { HostingConfig } from "@webiny/api-composition-core";

/**
 * The settings only a standalone API has. Variables a package also reads on AWS (storage, database,
 * request body limit, log level, ...) stay in that package.
 */
const ENV = {
    uploadSecret: "WEBINY_UPLOAD_SECRET",
    redisUrl: "WEBINY_REDIS_URL",
    keepAliveTimeout: "WEBINY_KEEP_ALIVE_TIMEOUT_MS"
} as const;

/**
 * The standalone API's settings, read from env: the ones it shares with other hosting types
 * (`hosting`) and its own. `fromEnv` throws one error naming every missing or invalid variable, so a
 * misconfigured container fails at boot instead of on the first upload or login.
 *
 * Nothing falls back to a default. `webiny watch` and `webiny serve` set the URLs when they spawn
 * the api, take the file storage settings from `<Infra.FileStorage.*>` in webiny.config, and read
 * the secrets from the project's `.env`. The secrets are never in webiny.config. A deployed
 * container must set all of them in its environment.
 */
export class EnvStandaloneConfig {
    private constructor(
        readonly hosting: HostingConfig.Interface,
        readonly fileStorage: {
            /** `WEBINY_UPLOAD_SECRET`. Required. */
            readonly uploadSecret: string;
        },
        /**
         * `WEBINY_REDIS_URL`. Optional. When set, websocket messages travel between API processes
         * through this Redis or Valkey server; required when more than one API process runs.
         */
        readonly redisUrl: string | undefined,
        /**
         * `WEBINY_KEEP_ALIVE_TIMEOUT_MS`. Optional. How long an idle HTTP connection stays open; set
         * it above the idle timeout of the proxy in front of the API. Unset keeps the server's
         * default of 65 s, above an AWS Application Load Balancer's 60 s.
         */
        readonly keepAliveTimeoutMs: number | undefined
    ) {}

    static fromEnv(env: Record<string, string | undefined>): EnvStandaloneConfig {
        const settings = EnvSettings.from(env);
        const hosting = EnvHostingConfig.read(settings);
        const uploadSecret = settings.requireSecret(ENV.uploadSecret);

        // The value may hold a password, so the error does not repeat it.
        const redisUrl = settings.read(ENV.redisUrl);
        if (redisUrl && !/^rediss?:\/\//.test(redisUrl)) {
            settings.addProblem(`${ENV.redisUrl} must start with redis:// or rediss://.`);
        }

        // Unset leaves the timeout to the server's default (65 s, in `createServerHandler`).
        const keepAliveTimeoutValue = settings.read(ENV.keepAliveTimeout);
        const keepAliveTimeoutMs = keepAliveTimeoutValue
            ? Number(keepAliveTimeoutValue)
            : undefined;
        if (
            keepAliveTimeoutMs !== undefined &&
            (!Number.isInteger(keepAliveTimeoutMs) || keepAliveTimeoutMs <= 0)
        ) {
            settings.addProblem(
                `${ENV.keepAliveTimeout} must be a positive whole number of milliseconds: "${keepAliveTimeoutValue}".`
            );
        }

        settings.assertValid({
            title: "The standalone API is missing required configuration:",
            hint: "Set them in the environment. For `webiny watch` and `webiny serve`, the project's .env file is read."
        });

        return new EnvStandaloneConfig(
            hosting,
            { uploadSecret },
            redisUrl || undefined,
            keepAliveTimeoutMs
        );
    }
}
