import { EnvHostingConfig } from "@webiny/api-composition-core";
import { EnvSettings } from "@webiny/api-composition-core";
import type { HostingConfig } from "@webiny/api-composition-core";

export class EnvCloudflareConfig {
    private constructor(
        readonly hosting: HostingConfig.Interface,
        readonly uploadSecret: string
    ) {}

    static fromEnv(env: Record<string, string | undefined>): EnvCloudflareConfig {
        const settings = EnvSettings.from(env);
        const hosting = EnvHostingConfig.read(settings);
        const uploadSecret = settings.requireSecret("WEBINY_UPLOAD_SECRET");

        settings.assertValid({
            title: "The API on Cloudflare is missing required configuration:",
            hint: "Set them as variables and secrets of both the API Worker and the setup Worker."
        });

        return new EnvCloudflareConfig(hosting, uploadSecret);
    }
}
