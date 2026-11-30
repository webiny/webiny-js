import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/feature/api";
import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";
import { PublicUrlsFeature } from "@webiny/api-core/features/publicUrls/index.js";
import { EnvStandaloneConfig } from "~/config/EnvStandaloneConfig.js";
import { StandaloneConfig } from "~/config/abstractions.js";
import { ConfigPublicUrlsFeature } from "~/publicUrls/feature.js";

const validEnv = {
    WEBINY_API_URL: "https://api.staging.example.com/",
    WEBINY_ADMIN_URL: "https://admin.staging.example.com",
    WEBINY_UPLOAD_SECRET: "staging-upload-secret",
    WEBINY_ENCRYPTION_PASSPHRASE: "staging-passphrase",
    WEBINY_HASHING_PEPPER: "staging-pepper"
};

describe("EnvStandaloneConfig", () => {
    it("reads every setting from env", () => {
        const config = EnvStandaloneConfig.fromEnv(validEnv);

        expect(config.apiUrl.toString()).toBe("https://api.staging.example.com");
        expect(config.adminUrl.toString()).toBe("https://admin.staging.example.com");
        expect(config.fileStorage).toEqual({ uploadSecret: "staging-upload-secret" });
        expect(config.encryption).toEqual({ passphrase: "staging-passphrase", salt: "" });
        expect(config.hashing).toEqual({ pepper: "staging-pepper" });
    });

    it("keeps secrets exactly as given, so derived keys and signatures match", () => {
        const config = EnvStandaloneConfig.fromEnv({
            ...validEnv,
            WEBINY_UPLOAD_SECRET: " upload secret ",
            WEBINY_ENCRYPTION_PASSPHRASE: " passphrase ",
            WEBINY_HASHING_PEPPER: "pepper\n"
        });

        expect(config.fileStorage.uploadSecret).toBe(" upload secret ");
        expect(config.encryption.passphrase).toBe(" passphrase ");
        expect(config.hashing.pepper).toBe("pepper\n");
    });

    it("treats a missing Admin URL as unknown", () => {
        const config = EnvStandaloneConfig.fromEnv({ ...validEnv, WEBINY_ADMIN_URL: undefined });

        expect(config.adminUrl.isKnown()).toBe(false);
    });

    it("names every missing or blank required variable in one error", () => {
        expect(() => EnvStandaloneConfig.fromEnv({ WEBINY_UPLOAD_SECRET: "   " })).toThrowError(
            [
                "The standalone API is missing required configuration:",
                "WEBINY_API_URL is not set.",
                "WEBINY_UPLOAD_SECRET is not set.",
                "WEBINY_ENCRYPTION_PASSPHRASE is not set.",
                "WEBINY_HASHING_PEPPER is not set."
            ].join("\n  ")
        );
    });

    it("rejects URLs that are not absolute http(s) URLs", () => {
        expect(() =>
            EnvStandaloneConfig.fromEnv({
                ...validEnv,
                WEBINY_API_URL: "api.example.com",
                WEBINY_ADMIN_URL: "ftp://admin.example.com"
            })
        ).toThrowError(
            [
                "The standalone API is missing required configuration:",
                'WEBINY_API_URL is not an absolute http(s) URL: "api.example.com".',
                'WEBINY_ADMIN_URL is not an absolute http(s) URL: "ftp://admin.example.com".'
            ].join("\n  ")
        );
    });

    it("has no Redis URL unless one is set", () => {
        const config = EnvStandaloneConfig.fromEnv(validEnv);

        expect(config.redisUrl).toBeUndefined();
    });

    it("reads the Redis URL", () => {
        const config = EnvStandaloneConfig.fromEnv({
            ...validEnv,
            WEBINY_REDIS_URL: "rediss://user:secret@valkey.internal:6380"
        });

        expect(config.redisUrl).toBe("rediss://user:secret@valkey.internal:6380");
    });

    // The value may hold a password, so the error does not repeat it.
    it("rejects a Redis URL with another scheme without echoing it", () => {
        expect(() =>
            EnvStandaloneConfig.fromEnv({
                ...validEnv,
                WEBINY_REDIS_URL: "http://user:secret@valkey"
            })
        ).toThrowError(
            [
                "The standalone API is missing required configuration:",
                "WEBINY_REDIS_URL must start with redis:// or rediss://."
            ].join("\n  ")
        );
    });

    it("leaves the keep-alive timeout to the server's default unless one is set", () => {
        const config = EnvStandaloneConfig.fromEnv(validEnv);

        expect(config.keepAliveTimeoutMs).toBeUndefined();
    });

    it("reads the keep-alive timeout", () => {
        const config = EnvStandaloneConfig.fromEnv({
            ...validEnv,
            WEBINY_KEEP_ALIVE_TIMEOUT_MS: "610000"
        });

        expect(config.keepAliveTimeoutMs).toBe(610_000);
    });

    it.each(["0", "-1", "65.5", "65s"])("rejects a keep-alive timeout of %s", value => {
        const read = () =>
            EnvStandaloneConfig.fromEnv({ ...validEnv, WEBINY_KEEP_ALIVE_TIMEOUT_MS: value });

        expect(read).toThrowError(
            `WEBINY_KEEP_ALIVE_TIMEOUT_MS must be a positive whole number of milliseconds: "${value}".`
        );
    });
});

describe("ConfigPublicUrls", () => {
    it("returns the URLs from the standalone config", async () => {
        const container = new Container();
        const standaloneConfig = EnvStandaloneConfig.fromEnv(validEnv);
        container.registerInstance(StandaloneConfig, standaloneConfig);
        PublicUrlsFeature.register(container);
        ConfigPublicUrlsFeature.register(container);

        const publicUrls = container.resolve(PublicUrls);
        const apiUrl = await publicUrls.getApiUrl();
        const adminUrl = await publicUrls.getAdminUrl();

        expect(apiUrl.toString()).toBe("https://api.staging.example.com");
        expect(adminUrl.toString()).toBe("https://admin.staging.example.com");
    });
});
