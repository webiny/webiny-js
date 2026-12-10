import { createFeature } from "@webiny/feature/api";
import { ClientModelProvider } from "./shared/ClientModelProvider.js";
import { CreateClientFeature } from "./createClient/feature.js";
import { GetClientFeature } from "./getClient/feature.js";
import { ApproveClientFeature } from "./approveClient/feature.js";

/**
 * Clients that registered themselves (RFC 7591). Every operation reads and writes them in the root
 * tenant.
 */
export const ClientsFeature = createFeature({
    name: "OAuth/Clients",
    register(container) {
        container.register(ClientModelProvider).inSingletonScope();
        CreateClientFeature.register(container);
        GetClientFeature.register(container);
        ApproveClientFeature.register(container);
    }
});
