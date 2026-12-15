import { createFeature } from "@webiny/feature/api";
import { GetNavigationSettingsBySystemUseCase } from "./GetNavigationSettingsBySystemUseCase.js";

export const GetNavigationSettingsBySystemFeature = createFeature({
    name: "NavigationMenus/GetNavigationSettingsBySystem",
    register(container) {
        container.register(GetNavigationSettingsBySystemUseCase);
    }
});
