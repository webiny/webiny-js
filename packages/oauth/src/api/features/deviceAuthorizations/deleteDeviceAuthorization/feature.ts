import { createFeature } from "@webiny/feature/api";
import { DeleteDeviceAuthorizationRepository } from "./DeleteDeviceAuthorizationRepository.js";
import { DeleteDeviceAuthorizationUseCase } from "./DeleteDeviceAuthorizationUseCase.js";

export const DeleteDeviceAuthorizationFeature = createFeature({
    name: "OAuth/DeleteDeviceAuthorization",
    register(container) {
        container.register(DeleteDeviceAuthorizationUseCase);
        container.register(DeleteDeviceAuthorizationRepository).inSingletonScope();
    }
});
