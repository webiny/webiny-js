import { createFeature } from "@webiny/feature/api";
import { ListNodeFieldsUseCase } from "./ListNodeFieldsUseCase.js";

export const ListNodeFieldsFeature = createFeature({
    name: "NavigationMenus/ListNodeFields",
    register(container) {
        container.register(ListNodeFieldsUseCase);
    }
});
