import { createFeature } from "@webiny/feature/api";
import { GroupMembersRepository } from "./GroupMembersRepository.js";

export const GroupMembersFeature = createFeature({
    name: "NavigationMenus/GroupMembers",
    register(container) {
        container.register(GroupMembersRepository).inSingletonScope();
    }
});
