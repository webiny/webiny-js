import { createFeature } from "@webiny/feature/api";
import { WriteMenuBySystemUseCase } from "./WriteMenuBySystemUseCase.js";

export const WriteMenuBySystemFeature = createFeature({
    name: "NavigationMenus/WriteMenuBySystem",
    register(container) {
        container.register(WriteMenuBySystemUseCase);
    }
});
