import { createFeature } from "@webiny/feature/api";
import { ClaimRefreshTokenRotationRepository } from "./ClaimRefreshTokenRotationRepository.js";
import { ClaimRefreshTokenRotationUseCase } from "./ClaimRefreshTokenRotationUseCase.js";

export const ClaimRefreshTokenRotationFeature = createFeature({
    name: "OAuth/ClaimRefreshTokenRotation",
    register(container) {
        container.register(ClaimRefreshTokenRotationUseCase);
        container.register(ClaimRefreshTokenRotationRepository).inSingletonScope();
    }
});
