import { createFeature } from "@webiny/feature/api";
import { MenuSettingsRecordRepository } from "./MenuSettingsRecordRepository.js";

export const MenuSettingsRecordsFeature = createFeature({
    name: "NavigationMenus/MenuSettingsRecords",
    register(container) {
        container.register(MenuSettingsRecordRepository).inSingletonScope();
    }
});
