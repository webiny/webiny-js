import { createFeature } from "@webiny/feature/api";
import { SigningKeyModelProvider } from "./shared/SigningKeyModelProvider.js";
import { ListSigningKeysFeature } from "./listSigningKeys/feature.js";
import { ListPublicSigningKeysFeature } from "./listPublicSigningKeys/feature.js";
import { CreateSigningKeyFeature } from "./createSigningKey/feature.js";

/**
 * The stored keys Webiny signs its tokens with. Every operation reads and writes them in the root
 * tenant.
 */
export const SigningKeysFeature = createFeature({
    name: "OAuth/SigningKeys",
    register(container) {
        container.register(SigningKeyModelProvider).inSingletonScope();
        ListSigningKeysFeature.register(container);
        ListPublicSigningKeysFeature.register(container);
        CreateSigningKeyFeature.register(container);
    }
});
