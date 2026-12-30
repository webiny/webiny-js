import { createFeature } from "@webiny/feature/api";
import { DeleteMenuUseCase } from "./DeleteMenuUseCase.js";
import { DeleteMenuRepository } from "./DeleteMenuRepository.js";

export const DeleteMenuFeature = createFeature({
    name: "NavigationMenus/DeleteMenu",
    register(container) {
        container.register(DeleteMenuUseCase);
        container.register(DeleteMenuRepository).inSingletonScope();
    }
});
