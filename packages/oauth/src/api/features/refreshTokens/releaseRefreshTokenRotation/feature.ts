import { createFeature } from "@webiny/feature/api";
import { ReleaseRefreshTokenRotationRepository } from "./ReleaseRefreshTokenRotationRepository.js";
import { ReleaseRefreshTokenRotationUseCase } from "./ReleaseRefreshTokenRotationUseCase.js";

export const ReleaseRefreshTokenRotationFeature = createFeature({
    name: "OAuth/ReleaseRefreshTokenRotation",
    register(container) {
        container.register(ReleaseRefreshTokenRotationUseCase);
        container.register(ReleaseRefreshTokenRotationRepository).inSingletonScope();
    }
});
