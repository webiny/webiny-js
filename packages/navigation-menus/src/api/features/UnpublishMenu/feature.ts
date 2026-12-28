import { createFeature } from "@webiny/feature/api";
import { UnpublishMenuUseCase } from "./UnpublishMenuUseCase.js";
import { UnpublishMenuRepository } from "./UnpublishMenuRepository.js";

export const UnpublishMenuFeature = createFeature({
    name: "NavigationMenus/UnpublishMenu",
    register(container) {
        container.register(UnpublishMenuUseCase);
        container.register(UnpublishMenuRepository).inSingletonScope();
    }
});
