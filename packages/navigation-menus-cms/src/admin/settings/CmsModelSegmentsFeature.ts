import { createFeature } from "@webiny/feature/admin";
import { SettingKeySegments as Abstraction } from "@webiny/navigation-menus/admin/features/SettingKeySegments/abstractions.js";
import { CmsModelSegments } from "./CmsModelSegments.js";

export const CmsModelSegmentsFeature = createFeature({
    name: "NavigationMenusCms/ModelSegments",
    register(container) {
        container.register(CmsModelSegments);
    },
    resolve(container) {
        return {
            segments: container.resolve(Abstraction)
        };
    }
});
