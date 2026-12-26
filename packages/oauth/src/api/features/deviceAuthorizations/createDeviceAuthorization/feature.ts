import { createFeature } from "@webiny/feature/api";
import { CreateDeviceAuthorizationRepository } from "./CreateDeviceAuthorizationRepository.js";
import { CreateDeviceAuthorizationUseCase } from "./CreateDeviceAuthorizationUseCase.js";

export const CreateDeviceAuthorizationFeature = createFeature({
    name: "OAuth/CreateDeviceAuthorization",
    register(container) {
        container.register(CreateDeviceAuthorizationUseCase);
        container.register(CreateDeviceAuthorizationRepository).inSingletonScope();
    }
});
