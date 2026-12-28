import { createFeature } from "@webiny/feature/api";
import { ListSettingsFieldsUseCase } from "./ListSettingsFieldsUseCase.js";

export const ListSettingsFieldsFeature = createFeature({
    name: "NavigationMenus/ListSettingsFields",
    register(container) {
        container.register(ListSettingsFieldsUseCase);
    }
});
