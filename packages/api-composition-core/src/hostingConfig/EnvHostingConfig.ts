import { PublicUrl } from "@webiny/api-core/features/publicUrls/index.js";
import type { HostingConfig } from "./abstractions.js";
import type { EnvSettings } from "./EnvSettings.js";

const ENV = {
    apiUrl: "WEBINY_API_URL",
    adminUrl: "WEBINY_ADMIN_URL",
    encryptionPassphrase: "WEBINY_ENCRYPTION_PASSPHRASE",
    encryptionSalt: "WEBINY_ENCRYPTION_SALT",
    hashingPepper: "WEBINY_HASHING_PEPPER"
} as const;

/**
 * The settings every env-configured hosting type shares. What is missing or invalid is added to
 * `settings`; the hosting type reads its own settings from it too, and then asserts them together.
 */
export class EnvHostingConfig implements HostingConfig.Interface {
    private constructor(
        readonly apiUrl: PublicUrl,
        readonly adminUrl: PublicUrl,
        readonly encryption: HostingConfig.Interface["encryption"],
        readonly hashing: HostingConfig.Interface["hashing"]
    ) {}

    static read(settings: EnvSettings): EnvHostingConfig {
        const apiUrlValue = settings.read(ENV.apiUrl);
        const apiUrl = PublicUrl.from(apiUrlValue);
        if (!apiUrlValue) {
            settings.addProblem(`${ENV.apiUrl} is not set.`);
        } else if (!apiUrl.isKnown()) {
            settings.addProblem(`${ENV.apiUrl} is not an absolute http(s) URL: "${apiUrlValue}".`);
        }

        const adminUrlValue = settings.read(ENV.adminUrl);
        const adminUrl = PublicUrl.from(adminUrlValue);
        if (adminUrlValue && !adminUrl.isKnown()) {
            settings.addProblem(
                `${ENV.adminUrl} is not an absolute http(s) URL: "${adminUrlValue}".`
            );
        }

        /*
         * Always required: no deploy step checks that encryption and hashing have their secrets, so
         * every start does.
         */
        const passphrase = settings.requireSecret(ENV.encryptionPassphrase);
        const pepper = settings.requireSecret(ENV.hashingPepper);
        const salt = settings.readSecret(ENV.encryptionSalt);

        return new EnvHostingConfig(apiUrl, adminUrl, { passphrase, salt }, { pepper });
    }
}
