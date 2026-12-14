import { createFeature } from "@webiny/feature/admin";
import { ApproveDeviceAuthorizationUseCase as ApproveAbstraction } from "./abstractions.js";
import { DenyDeviceAuthorizationUseCase as DenyAbstraction } from "./abstractions.js";
import { GetDeviceAuthorizationUseCase as GetAbstraction } from "./abstractions.js";
import { ApproveDeviceAuthorizationUseCase } from "./ApproveDeviceAuthorizationUseCase.js";
import { DenyDeviceAuthorizationUseCase } from "./DenyDeviceAuthorizationUseCase.js";
import { DeviceAuthorizationGraphQLGateway } from "./DeviceAuthorizationGraphQLGateway.js";
import { GetDeviceAuthorizationUseCase } from "./GetDeviceAuthorizationUseCase.js";

export const DeviceAuthorizationsFeature = createFeature({
    name: "OAuth/DeviceAuthorizations",
    register(container) {
        container.register(GetDeviceAuthorizationUseCase);
        container.register(ApproveDeviceAuthorizationUseCase);
        container.register(DenyDeviceAuthorizationUseCase);
        container.register(DeviceAuthorizationGraphQLGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            get: container.resolve(GetAbstraction),
            approve: container.resolve(ApproveAbstraction),
            deny: container.resolve(DenyAbstraction)
        };
    }
});
