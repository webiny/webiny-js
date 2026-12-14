import { createFeature } from "@webiny/feature/api";
import { DeleteAuthorizationRequestRepository } from "./DeleteAuthorizationRequestRepository.js";
import { DeleteAuthorizationRequestUseCase } from "./DeleteAuthorizationRequestUseCase.js";

export const DeleteAuthorizationRequestFeature = createFeature({
    name: "OAuth/DeleteAuthorizationRequest",
    register(container) {
        container.register(DeleteAuthorizationRequestUseCase);
        container.register(DeleteAuthorizationRequestRepository).inSingletonScope();
    }
});
