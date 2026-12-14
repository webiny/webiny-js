import { createFeature } from "@webiny/feature/api";
import { CreateRefreshTokenRepository } from "./CreateRefreshTokenRepository.js";
import { CreateRefreshTokenUseCase } from "./CreateRefreshTokenUseCase.js";

export const CreateRefreshTokenFeature = createFeature({
    name: "OAuth/CreateRefreshToken",
    register(container) {
        container.register(CreateRefreshTokenUseCase);
        container.register(CreateRefreshTokenRepository).inSingletonScope();
    }
});
