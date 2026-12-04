import { Result } from "@webiny/feature/api";
import { GroupMembersRepository as RepositoryAbstraction } from "./abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

class GroupMembersRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly requests: GroupRequestRepository.Interface
    ) {}

    async execute(
        groupId: string
    ): Promise<Result<NavigationMenuSettingsRecord[], NavigationMenuPersistenceError>> {
        const listedResult = await this.settingsRecords.listByGroup(groupId);
        if (listedResult.isFail()) {
            return Result.fail(listedResult.error);
        }

        const requestResult = await this.requests.get(groupId);
        if (requestResult.isFail()) {
            return Result.fail(requestResult.error);
        }

        const ids = new Set<string>(listedResult.value.map(item => item.menuId));
        for (const menuId of Object.keys(requestResult.value?.touchedMenuIds ?? {})) {
            ids.add(menuId);
        }

        const recordsResult = await this.settingsRecords.getMany([...ids]);
        if (recordsResult.isFail()) {
            return Result.fail(recordsResult.error);
        }

        return Result.ok(recordsResult.value.filter(item => item.groupId === groupId));
    }
}

export const GroupMembersRepository = RepositoryAbstraction.createImplementation({
    implementation: GroupMembersRepositoryImpl,
    dependencies: [MenuSettingsRecordRepository, GroupRequestRepository]
});
