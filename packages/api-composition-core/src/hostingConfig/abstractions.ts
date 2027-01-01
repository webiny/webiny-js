import { createAbstraction } from "@webiny/feature/api";
import type { PublicUrl } from "@webiny/api-core/features/publicUrls/index.js";

export interface IHostingConfig {
    /** `WEBINY_API_URL`. Required. */
    readonly apiUrl: PublicUrl;
    /** `WEBINY_ADMIN_URL`. Optional: unknown when not set. */
    readonly adminUrl: PublicUrl;
    readonly encryption: {
        /** `WEBINY_ENCRYPTION_PASSPHRASE`. Required: the API always encrypts. */
        readonly passphrase: string;
        /** `WEBINY_ENCRYPTION_SALT`. Optional. */
        readonly salt: string;
    };
    readonly hashing: {
        /** `WEBINY_HASHING_PEPPER`. Required: the API always peppers its hashes. */
        readonly pepper: string;
    };
}

/**
 * The deployment-specific settings of every hosting type that reads them from the environment when
 * the API starts. Nothing here is baked into the build, so one build runs in every environment.
 */
export const HostingConfig = createAbstraction<IHostingConfig>("Core/HostingConfig");

export namespace HostingConfig {
    export type Interface = IHostingConfig;
}
