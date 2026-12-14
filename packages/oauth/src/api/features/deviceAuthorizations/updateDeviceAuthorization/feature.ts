import { createFeature } from "@webiny/feature/api";
import { UpdateDeviceAuthorizationRepository } from "./UpdateDeviceAuthorizationRepository.js";
import { UpdateDeviceAuthorizationUseCase } from "./UpdateDeviceAuthorizationUseCase.js";

export const UpdateDeviceAuthorizationFeature = createFeature({
    name: "OAuth/UpdateDeviceAuthorization",
    register(container) {
        container.register(UpdateDeviceAuthorizationUseCase);
        container.register(UpdateDeviceAuthorizationRepository).inSingletonScope();
    }
});
