import { createFeature } from "@webiny/feature/api";
import { GrantModelProvider } from "./shared/GrantModelProvider.js";
import { CreateGrantFeature } from "./createGrant/feature.js";
import { GetGrantFeature } from "./getGrant/feature.js";
import { UpdateGrantFeature } from "./updateGrant/feature.js";
import { DeleteGrantFeature } from "./deleteGrant/feature.js";
import { ListGrantsFeature } from "./listGrants/feature.js";

/**
 * Grants: what a user approved for a client, in which tenants. Every operation reads and writes
 * them in the root tenant.
 */
export const GrantsFeature = createFeature({
    name: "OAuth/Grants",
    register(container) {
        container.register(GrantModelProvider).inSingletonScope();
        CreateGrantFeature.register(container);
        GetGrantFeature.register(container);
        UpdateGrantFeature.register(container);
        DeleteGrantFeature.register(container);
        ListGrantsFeature.register(container);
    }
});
