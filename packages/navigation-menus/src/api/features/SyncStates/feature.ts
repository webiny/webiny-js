import { createFeature } from "@webiny/feature/api";
import { SyncStateRepository } from "./SyncStateRepository.js";

export const SyncStatesFeature = createFeature({
    name: "NavigationMenus/SyncStates",
    register(container) {
        container.register(SyncStateRepository).inSingletonScope();
    }
});
