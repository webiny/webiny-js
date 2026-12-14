import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface IGroupMembersRepository {
    /**
     * The settings records of a group, read by id: the ids come from the group list and from
     * the group request's touched ids, so a menu the list index has not caught up with is found.
     */
    execute(
        groupId: string
    ): Promise<Result<NavigationMenuSettingsRecord[], NavigationMenuPersistenceError>>;
}

export const GroupMembersRepository = createAbstraction<IGroupMembersRepository>(
    "NavigationMenus/GroupMembersRepository"
);

export namespace GroupMembersRepository {
    export type Interface = IGroupMembersRepository;
}
