import { createFeature } from "@webiny/feature/api";
import { ClaimAuthorizationCodeRepository } from "./ClaimAuthorizationCodeRepository.js";
import { ClaimAuthorizationCodeUseCase } from "./ClaimAuthorizationCodeUseCase.js";

export const ClaimAuthorizationCodeFeature = createFeature({
    name: "OAuth/ClaimAuthorizationCode",
    register(container) {
        container.register(ClaimAuthorizationCodeUseCase);
        container.register(ClaimAuthorizationCodeRepository).inSingletonScope();
    }
});
