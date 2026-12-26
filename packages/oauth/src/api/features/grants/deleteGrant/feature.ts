import { createFeature } from "@webiny/feature/api";
import { DeleteGrantRepository } from "./DeleteGrantRepository.js";
import { DeleteGrantUseCase } from "./DeleteGrantUseCase.js";

export const DeleteGrantFeature = createFeature({
    name: "OAuth/DeleteGrant",
    register(container) {
        container.register(DeleteGrantUseCase);
        container.register(DeleteGrantRepository).inSingletonScope();
    }
});
