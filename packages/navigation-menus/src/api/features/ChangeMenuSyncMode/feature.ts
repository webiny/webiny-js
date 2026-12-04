import { createFeature } from "@webiny/feature/api";
import { ChangeMenuSyncModeUseCase } from "./ChangeMenuSyncModeUseCase.js";

export const ChangeMenuSyncModeFeature = createFeature({
    name: "NavigationMenus/ChangeMenuSyncMode",
    register(container) {
        container.register(ChangeMenuSyncModeUseCase);
    }
});
