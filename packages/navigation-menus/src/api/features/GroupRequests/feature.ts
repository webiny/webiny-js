import { createFeature } from "@webiny/feature/api";
import { GroupRequestRepository } from "./GroupRequestRepository.js";

export const GroupRequestsFeature = createFeature({
    name: "NavigationMenus/GroupRequests",
    register(container) {
        container.register(GroupRequestRepository).inSingletonScope();
    }
});
