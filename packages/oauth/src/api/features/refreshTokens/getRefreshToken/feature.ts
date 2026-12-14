import { createFeature } from "@webiny/feature/api";
import { GetRefreshTokenRepository } from "./GetRefreshTokenRepository.js";
import { GetRefreshTokenUseCase } from "./GetRefreshTokenUseCase.js";

export const GetRefreshTokenFeature = createFeature({
    name: "OAuth/GetRefreshToken",
    register(container) {
        container.register(GetRefreshTokenUseCase);
        container.register(GetRefreshTokenRepository).inSingletonScope();
    }
});
