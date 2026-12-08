import { createFeature } from "@webiny/feature/admin";
import { ApproveAuthorizationRequestUseCase as ApproveAbstraction } from "./abstractions.js";
import { DenyAuthorizationRequestUseCase as DenyAbstraction } from "./abstractions.js";
import { GetAuthorizationRequestUseCase as GetAbstraction } from "./abstractions.js";
import { GetAuthorizationRequestClientUseCase as GetClientAbstraction } from "./abstractions.js";
import { ApproveAuthorizationRequestUseCase } from "./ApproveAuthorizationRequestUseCase.js";
import { AuthorizationRequestGraphQLGateway } from "./AuthorizationRequestGraphQLGateway.js";
import { DenyAuthorizationRequestUseCase } from "./DenyAuthorizationRequestUseCase.js";
import { GetAuthorizationRequestUseCase } from "./GetAuthorizationRequestUseCase.js";
import { GetAuthorizationRequestClientUseCase } from "./GetAuthorizationRequestClientUseCase.js";

// Needs `BrowserLocationFeature`.
export const AuthorizationRequestsFeature = createFeature({
    name: "OAuth/AuthorizationRequests",
    register(container) {
        container.register(GetAuthorizationRequestUseCase);
        container.register(GetAuthorizationRequestClientUseCase);
        container.register(ApproveAuthorizationRequestUseCase);
        container.register(DenyAuthorizationRequestUseCase);
        container.register(AuthorizationRequestGraphQLGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            get: container.resolve(GetAbstraction),
            getClient: container.resolve(GetClientAbstraction),
            approve: container.resolve(ApproveAbstraction),
            deny: container.resolve(DenyAbstraction)
        };
    }
});
