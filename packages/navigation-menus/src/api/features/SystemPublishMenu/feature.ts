import { createFeature } from "@webiny/feature/api";
import { SystemPublishMenuUseCase } from "./SystemPublishMenuUseCase.js";

export const SystemPublishMenuFeature = createFeature({
    name: "NavigationMenus/SystemPublishMenu",
    register(container) {
        container.register(SystemPublishMenuUseCase);
    }
});
