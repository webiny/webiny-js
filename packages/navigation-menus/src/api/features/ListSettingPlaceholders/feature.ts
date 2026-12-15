import { createFeature } from "@webiny/feature/api";
import { ListSettingPlaceholdersUseCase } from "./ListSettingPlaceholdersUseCase.js";

export const ListSettingPlaceholdersFeature = createFeature({
    name: "NavigationMenus/ListSettingPlaceholders",
    register(container) {
        container.register(ListSettingPlaceholdersUseCase);
    }
});
