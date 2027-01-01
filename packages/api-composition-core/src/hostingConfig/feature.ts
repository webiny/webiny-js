import { createFeature } from "@webiny/feature/api";
import { HostingEncryptionConfig } from "./HostingEncryptionConfig.js";
import { HostingHashingConfig } from "./HostingHashingConfig.js";
import { HostingPublicUrls } from "./HostingPublicUrls.js";

/**
 * Replaces api-core's public URLs and build-param crypto configs with ones that read `HostingConfig`,
 * which the hosting type registers in the root.
 */
export const HostingConfigFeature = createFeature({
    name: "HostingConfigFeature",
    register(container) {
        container.register(HostingPublicUrls);
        container.register(HostingEncryptionConfig);
        container.register(HostingHashingConfig);
    }
});
