import { createFeature } from "@webiny/feature/api";
import { AuthorizationCodeModelProvider } from "./shared/AuthorizationCodeModelProvider.js";
import { CreateAuthorizationCodeFeature } from "./createAuthorizationCode/feature.js";
import { GetAuthorizationCodeFeature } from "./getAuthorizationCode/feature.js";
import { ClaimAuthorizationCodeFeature } from "./claimAuthorizationCode/feature.js";

/**
 * Authorization codes, stored under the hash of the code. Every operation reads and writes them in
 * the root tenant.
 */
export const AuthorizationCodesFeature = createFeature({
    name: "OAuth/AuthorizationCodes",
    register(container) {
        container.register(AuthorizationCodeModelProvider).inSingletonScope();
        CreateAuthorizationCodeFeature.register(container);
        GetAuthorizationCodeFeature.register(container);
        ClaimAuthorizationCodeFeature.register(container);
    }
});
