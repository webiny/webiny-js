import { createFeature } from "@webiny/feature/api";
import { GetWriteBaseRepository } from "./GetWriteBaseRepository.js";

export const GetWriteBaseFeature = createFeature({
    name: "NavigationMenus/GetWriteBase",
    register(container) {
        container.register(GetWriteBaseRepository).inSingletonScope();
    }
});
