import { createFeature } from "@webiny/feature/api";
import { GetMenuSettingsRecordBySystemUseCase } from "./GetMenuSettingsRecordBySystemUseCase.js";

export const GetMenuSettingsRecordBySystemFeature = createFeature({
    name: "NavigationMenus/GetMenuSettingsRecordBySystem",
    register(container) {
        container.register(GetMenuSettingsRecordBySystemUseCase);
    }
});
