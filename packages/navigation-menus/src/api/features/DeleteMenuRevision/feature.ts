import { createFeature } from "@webiny/feature/api";
import { DeleteMenuRevisionUseCase } from "./DeleteMenuRevisionUseCase.js";
import { DeleteMenuRevisionRepository } from "./DeleteMenuRevisionRepository.js";

export const DeleteMenuRevisionFeature = createFeature({
    name: "NavigationMenus/DeleteMenuRevision",
    register(container) {
        container.register(DeleteMenuRevisionUseCase);
        container.register(DeleteMenuRevisionRepository).inSingletonScope();
    }
});
