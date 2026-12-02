import { createFeature } from "@webiny/feature/api";
import { PublishMenuUseCase } from "./PublishMenuUseCase.js";
import { PublishMenuRepository } from "./PublishMenuRepository.js";

export const PublishMenuFeature = createFeature({
    name: "NavigationMenus/PublishMenu",
    register(container) {
        container.register(PublishMenuUseCase);
        container.register(PublishMenuRepository).inSingletonScope();
    }
});
