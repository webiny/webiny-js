import { createFeature } from "@webiny/feature/api";
import { GetAuthorizationRequestByIdRepository } from "./GetAuthorizationRequestByIdRepository.js";
import { GetAuthorizationRequestByIdUseCase } from "./GetAuthorizationRequestByIdUseCase.js";

export const GetAuthorizationRequestByIdFeature = createFeature({
    name: "OAuth/GetAuthorizationRequestById",
    register(container) {
        container.register(GetAuthorizationRequestByIdUseCase);
        container.register(GetAuthorizationRequestByIdRepository).inSingletonScope();
    }
});
