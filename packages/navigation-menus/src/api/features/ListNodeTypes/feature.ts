import { createFeature } from "@webiny/feature/api";
import { ListNodeTypesUseCase } from "./ListNodeTypesUseCase.js";

export const ListNodeTypesFeature = createFeature({
    name: "NavigationMenus/ListNodeTypes",
    register(container) {
        container.register(ListNodeTypesUseCase);
    }
});
