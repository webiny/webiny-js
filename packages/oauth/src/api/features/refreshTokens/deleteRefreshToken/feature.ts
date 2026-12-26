import { createFeature } from "@webiny/feature/api";
import { DeleteRefreshTokenRepository } from "./DeleteRefreshTokenRepository.js";
import { DeleteRefreshTokenUseCase } from "./DeleteRefreshTokenUseCase.js";

export const DeleteRefreshTokenFeature = createFeature({
    name: "OAuth/DeleteRefreshToken",
    register(container) {
        container.register(DeleteRefreshTokenUseCase);
        container.register(DeleteRefreshTokenRepository).inSingletonScope();
    }
});
