import { createFeature } from "@webiny/feature/api";
import { WriteMenuBySystemUseCase } from "./WriteMenuBySystemUseCase.js";
import { WriteMenuBySystemRepository } from "./WriteMenuBySystemRepository.js";

export const WriteMenuBySystemFeature = createFeature({
    name: "NavigationMenus/WriteMenuBySystem",
    register(container) {
        container.register(WriteMenuBySystemUseCase);
        container.register(WriteMenuBySystemRepository).inSingletonScope();
    }
});
