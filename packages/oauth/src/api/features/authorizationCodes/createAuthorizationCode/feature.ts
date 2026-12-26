import { createFeature } from "@webiny/feature/api";
import { CreateAuthorizationCodeRepository } from "./CreateAuthorizationCodeRepository.js";
import { CreateAuthorizationCodeUseCase } from "./CreateAuthorizationCodeUseCase.js";

export const CreateAuthorizationCodeFeature = createFeature({
    name: "OAuth/CreateAuthorizationCode",
    register(container) {
        container.register(CreateAuthorizationCodeUseCase);
        container.register(CreateAuthorizationCodeRepository).inSingletonScope();
    }
});
