import { createFeature } from "@webiny/feature/api";
import { AuthorizationServerDiscovery } from "./AuthorizationServerDiscovery.js";

export const DiscoveryFeature = createFeature({
    name: "Ctl/Discovery",
    register(container) {
        container.register(AuthorizationServerDiscovery).inSingletonScope();
    }
});
