import { createFeature } from "@webiny/feature/api";
import { GroupOwnerRepository } from "./GroupOwnerRepository.js";

export const GroupOwnersFeature = createFeature({
    name: "NavigationMenus/GroupOwners",
    register(container) {
        container.register(GroupOwnerRepository).inSingletonScope();
    }
});
