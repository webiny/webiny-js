import { createFeature } from "@webiny/feature/api";
import { GetMenuUseCase } from "./GetMenuUseCase.js";
import { GetMenuRepository } from "./GetMenuRepository.js";

export const GetMenuFeature = createFeature({
    name: "NavigationMenus/GetMenu",
    register(container) {
        container.register(GetMenuUseCase);
        container.register(GetMenuRepository).inSingletonScope();
    }
});
