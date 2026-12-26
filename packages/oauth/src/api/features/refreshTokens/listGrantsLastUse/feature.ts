import { createFeature } from "@webiny/feature/api";
import { ListGrantsLastUseRepository } from "./ListGrantsLastUseRepository.js";
import { ListGrantsLastUseUseCase } from "./ListGrantsLastUseUseCase.js";

export const ListGrantsLastUseFeature = createFeature({
    name: "OAuth/ListGrantsLastUse",
    register(container) {
        container.register(ListGrantsLastUseUseCase);
        container.register(ListGrantsLastUseRepository).inSingletonScope();
    }
});
