import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/feature/api";
import { BuildParams } from "@webiny/api-core/features/buildParams/index.js";
import { EncryptionConfig } from "@webiny/api-core/features/encryption/index.js";
import { HashingConfig } from "@webiny/api-core/features/hashing/index.js";
import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";
import { PublicUrlsFeature } from "@webiny/api-core/features/publicUrls/index.js";
import { EnvHostingConfig } from "~/index.js";
import { EnvSettings } from "~/index.js";
import { HostingConfig } from "~/index.js";
import { HostingConfigFeature } from "~/index.js";
import { createTestBuildParams } from "./createTestBuildParams.js";

type Env = Record<string, string | undefined>;

const validEnv = {
    WEBINY_API_URL: "https://api.staging.example.com/",
    WEBINY_ADMIN_URL: "https://admin.staging.example.com",
    WEBINY_ENCRYPTION_PASSPHRASE: "staging-passphrase",
    WEBINY_HASHING_PEPPER: "staging-pepper"
};

const errorText = { title: "The API is missing settings:", hint: "Set them." };

const readConfig = (env: Env) => {
    const settings = EnvSettings.from(env);
    const config = EnvHostingConfig.read(settings);
    settings.assertValid(errorText);
    return config;
};

const createContainer = (env: Env, params: Record<string, unknown> = {}) => {
    const container = new Container();
    const config = readConfig(env);
    const buildParams = createTestBuildParams(params);
    container.registerInstance(HostingConfig, config);
    container.registerInstance(BuildParams, buildParams);
    PublicUrlsFeature.register(container);
    HostingConfigFeature.register(container);
    return container;
};

describe("EnvHostingConfig", () => {
    it("reads every setting from env", () => {
        const config = readConfig(validEnv);

        expect(config.apiUrl.toString()).toBe("https://api.staging.example.com");
        expect(config.adminUrl.toString()).toBe("https://admin.staging.example.com");
        expect(config.encryption).toEqual({ passphrase: "staging-passphrase", salt: "" });
        expect(config.hashing).toEqual({ pepper: "staging-pepper" });
    });

    it("keeps secrets exactly as given, so derived keys and signatures match", () => {
        const config = readConfig({
            ...validEnv,
            WEBINY_ENCRYPTION_PASSPHRASE: " passphrase ",
            WEBINY_ENCRYPTION_SALT: " salt ",
            WEBINY_HASHING_PEPPER: "pepper\n"
        });

        expect(config.encryption).toEqual({ passphrase: " passphrase ", salt: " salt " });
        expect(config.hashing.pepper).toBe("pepper\n");
    });

    it("treats a missing Admin URL as unknown", () => {
        const config = readConfig({ ...validEnv, WEBINY_ADMIN_URL: undefined });

        expect(config.adminUrl.isKnown()).toBe(false);
    });

    it("names every missing or blank required variable in one error", () => {
        expect(() => readConfig({ WEBINY_HASHING_PEPPER: "   " })).toThrowError(
            [
                "The API is missing settings:",
                "  WEBINY_API_URL is not set.",
                "  WEBINY_ENCRYPTION_PASSPHRASE is not set.",
                "  WEBINY_HASHING_PEPPER is not set.",
                "Set them."
            ].join("\n")
        );
    });

    it("rejects URLs that are not absolute http(s) URLs", () => {
        const read = () =>
            readConfig({
                ...validEnv,
                WEBINY_API_URL: "api.example.com",
                WEBINY_ADMIN_URL: "ftp://admin.example.com"
            });

        expect(read).toThrowError(
            [
                "The API is missing settings:",
                'WEBINY_API_URL is not an absolute http(s) URL: "api.example.com".',
                'WEBINY_ADMIN_URL is not an absolute http(s) URL: "ftp://admin.example.com".'
            ].join("\n  ")
        );
    });
});

describe("HostingConfigFeature", () => {
    it("returns the public URLs from env", async () => {
        const container = createContainer(validEnv);

        const publicUrls = container.resolve(PublicUrls);
        const apiUrl = await publicUrls.getApiUrl();
        const adminUrl = await publicUrls.getAdminUrl();

        expect(apiUrl.toString()).toBe("https://api.staging.example.com");
        expect(adminUrl.toString()).toBe("https://admin.staging.example.com");
    });

    it("takes the crypto secrets from env and the rest from the build", () => {
        const container = createContainer(
            { ...validEnv, WEBINY_ENCRYPTION_SALT: "salt" },
            { EncryptionAlgorithm: "aes-128-gcm", HashingCost: "32768" }
        );

        expect(container.resolve(EncryptionConfig)).toEqual({
            passphrase: "staging-passphrase",
            salt: "salt",
            algorithm: "aes-128-gcm"
        });
        expect(container.resolve(HashingConfig)).toEqual({
            pepper: "staging-pepper",
            costN: 32768
        });
    });

    it("always encrypts and peppers, with defaults for the algorithm and cost", () => {
        const container = createContainer(validEnv);

        expect(container.resolve(EncryptionConfig)).toEqual({
            passphrase: "staging-passphrase",
            salt: "",
            algorithm: "aes-256-gcm"
        });
        expect(container.resolve(HashingConfig)).toEqual({ pepper: "staging-pepper", costN: null });
    });
});
