import { createFeature } from "@webiny/feature/api";
import { ListGrantsRepository } from "./ListGrantsRepository.js";
import { ListGrantsUseCase } from "./ListGrantsUseCase.js";

export const ListGrantsFeature = createFeature({
    name: "OAuth/ListGrants",
    register(container) {
        container.register(ListGrantsUseCase);
        container.register(ListGrantsRepository).inSingletonScope();
    }
});
