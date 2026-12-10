import { createFeature } from "@webiny/feature/api";
import { ListSigningKeysRepository } from "./ListSigningKeysRepository.js";
import { ListSigningKeysUseCase } from "./ListSigningKeysUseCase.js";

export const ListSigningKeysFeature = createFeature({
    name: "OAuth/ListSigningKeys",
    register(container) {
        container.register(ListSigningKeysUseCase);
        container.register(ListSigningKeysRepository).inSingletonScope();
    }
});
