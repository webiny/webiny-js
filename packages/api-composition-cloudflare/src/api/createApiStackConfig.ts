import { HostingConfigFeature } from "@webiny/api-composition-core";
import type { RegisterApiRequestStackConfig } from "@webiny/api-composition-core";
import { FileManagerStandaloneFeature } from "@webiny/api-file-manager-standalone";
import type { EnvCloudflareConfig } from "~/config/EnvCloudflareConfig.js";
import { UnavailableObjectStorage } from "~/placeholders/index.js";
import { UnavailableSchedulerService } from "~/placeholders/index.js";
import type { CloudflareApiConfig } from "./types.js";

export function createApiStackConfig(
    config: CloudflareApiConfig,
    env: EnvCloudflareConfig
): RegisterApiRequestStackConfig {
    return {
        extensions: config.extensions,
        transports: {
            hostingConfig: scope => {
                HostingConfigFeature.register(scope);
            },
            scheduler: scope => {
                scope.register(UnavailableSchedulerService);
            },
            fileManager: scope => {
                FileManagerStandaloneFeature.register(scope, { uploadSecret: env.uploadSecret });
                scope.register(UnavailableObjectStorage);
            }
        }
    };
}
