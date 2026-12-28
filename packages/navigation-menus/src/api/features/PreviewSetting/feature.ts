import { createFeature } from "@webiny/feature/api";
import { PreviewSettingUseCase } from "./PreviewSettingUseCase.js";

export const PreviewSettingFeature = createFeature({
    name: "NavigationMenus/PreviewSetting",
    register(container) {
        container.register(PreviewSettingUseCase);
    }
});
