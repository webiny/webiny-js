import { createFeature } from "@webiny/feature/api";
import { GetWebsiteMenuUseCase } from "./GetWebsiteMenuUseCase.js";

export const GetWebsiteMenuFeature = createFeature({
    name: "NavigationMenus/GetWebsiteMenu",
    register(container) {
        container.register(GetWebsiteMenuUseCase);
    }
});
