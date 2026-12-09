import { createFeature } from "@webiny/feature/api";
import { MenuLanguageMapper } from "./MenuLanguageMapper.js";

export const MenuLanguageMapperFeature = createFeature({
    name: "NavigationMenus/MenuLanguageMapper",
    register(container) {
        container.register(MenuLanguageMapper).inSingletonScope();
    }
});
