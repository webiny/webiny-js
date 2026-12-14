import { createFeature } from "@webiny/feature/api";
import { AuthorizationRequestModelProvider } from "./shared/AuthorizationRequestModelProvider.js";
import { CreateAuthorizationRequestFeature } from "./createAuthorizationRequest/feature.js";
import { GetAuthorizationRequestByIdFeature } from "./getAuthorizationRequestById/feature.js";
import { DeleteAuthorizationRequestFeature } from "./deleteAuthorizationRequest/feature.js";

/**
 * `/oauth/authorize` requests waiting for the user in Admin. Every operation reads and writes them
 * in the root tenant.
 */
export const AuthorizationRequestsFeature = createFeature({
    name: "OAuth/AuthorizationRequests",
    register(container) {
        container.register(AuthorizationRequestModelProvider).inSingletonScope();
        CreateAuthorizationRequestFeature.register(container);
        GetAuthorizationRequestByIdFeature.register(container);
        DeleteAuthorizationRequestFeature.register(container);
    }
});
