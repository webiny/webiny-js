import { createFeature } from "@webiny/feature/api";
import { CreateAuthorizationRequestRepository } from "./CreateAuthorizationRequestRepository.js";
import { CreateAuthorizationRequestUseCase } from "./CreateAuthorizationRequestUseCase.js";

export const CreateAuthorizationRequestFeature = createFeature({
    name: "OAuth/CreateAuthorizationRequest",
    register(container) {
        container.register(CreateAuthorizationRequestUseCase);
        container.register(CreateAuthorizationRequestRepository).inSingletonScope();
    }
});
