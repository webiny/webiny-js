import { createFeature } from "@webiny/feature/api";
import { GetGrantRepository } from "./GetGrantRepository.js";
import { GetGrantUseCase } from "./GetGrantUseCase.js";

export const GetGrantFeature = createFeature({
    name: "OAuth/GetGrant",
    register(container) {
        container.register(GetGrantUseCase);
        container.register(GetGrantRepository).inSingletonScope();
    }
});
