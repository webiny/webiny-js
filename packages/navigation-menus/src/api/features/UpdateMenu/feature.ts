import { createFeature } from "@webiny/feature/api";
import { UpdateMenuUseCase } from "./UpdateMenuUseCase.js";
import { UpdateMenuRepository } from "./UpdateMenuRepository.js";

export const UpdateMenuFeature = createFeature({
    name: "NavigationMenus/UpdateMenu",
    register(container) {
        container.register(UpdateMenuUseCase);
        container.register(UpdateMenuRepository).inSingletonScope();
    }
});
