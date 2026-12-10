import { createFeature } from "@webiny/feature/api";
import { GetClientRepository } from "./GetClientRepository.js";
import { GetClientUseCase } from "./GetClientUseCase.js";

export const GetClientFeature = createFeature({
    name: "OAuth/GetClient",
    register(container) {
        container.register(GetClientUseCase);
        container.register(GetClientRepository).inSingletonScope();
    }
});
