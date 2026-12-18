import { createFeature } from "@webiny/feature/api";
import { DeleteGrantRefreshTokensRepository } from "./DeleteGrantRefreshTokensRepository.js";
import { DeleteGrantRefreshTokensUseCase } from "./DeleteGrantRefreshTokensUseCase.js";

export const DeleteGrantRefreshTokensFeature = createFeature({
    name: "OAuth/DeleteGrantRefreshTokens",
    register(container) {
        container.register(DeleteGrantRefreshTokensUseCase);
        container.register(DeleteGrantRefreshTokensRepository).inSingletonScope();
    }
});
