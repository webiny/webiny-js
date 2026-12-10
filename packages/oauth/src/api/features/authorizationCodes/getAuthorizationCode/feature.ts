import { createFeature } from "@webiny/feature/api";
import { GetAuthorizationCodeRepository } from "./GetAuthorizationCodeRepository.js";
import { GetAuthorizationCodeUseCase } from "./GetAuthorizationCodeUseCase.js";

export const GetAuthorizationCodeFeature = createFeature({
    name: "OAuth/GetAuthorizationCode",
    register(container) {
        container.register(GetAuthorizationCodeUseCase);
        container.register(GetAuthorizationCodeRepository).inSingletonScope();
    }
});
