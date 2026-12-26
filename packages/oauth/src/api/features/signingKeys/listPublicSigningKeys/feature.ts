import { createFeature } from "@webiny/feature/api";
import { ListPublicSigningKeysRepository } from "./ListPublicSigningKeysRepository.js";
import { ListPublicSigningKeysUseCase } from "./ListPublicSigningKeysUseCase.js";

export const ListPublicSigningKeysFeature = createFeature({
    name: "OAuth/ListPublicSigningKeys",
    register(container) {
        container.register(ListPublicSigningKeysUseCase);
        container.register(ListPublicSigningKeysRepository).inSingletonScope();
    }
});
