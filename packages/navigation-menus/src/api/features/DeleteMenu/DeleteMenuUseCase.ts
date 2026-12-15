import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { DeleteMenuRepository } from "./abstractions/index.js";
import { DeleteMenuUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { NavigationMenuAfterDeleteEvent } from "./events.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { GroupMembersRepository } from "~/api/features/GroupMembers/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { GetMenuRepository } from "~/api/features/GetMenu/abstractions/index.js";
import { NavigationMenuHasCopiesError } from "~/api/domain/errors.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";

class DeleteMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly groupMembers: GroupMembersRepository.Interface,
        private readonly groups: MenuGroupRepository.Interface,
        private readonly getMenu: GetMenuRepository.Interface,
        private readonly repository: DeleteMenuRepository.Interface,
        private readonly eventPublisher: EventPublisher.Interface
    ) {}

    async execute(menuId: string): Promise<Result<void, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canDelete("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const recordResult = await this.settingsRecords.get(menuId);
        if (recordResult.isFail()) {
            return Result.fail(recordResult.error);
        }
        const record = recordResult.value;

        let groupId = menuId;
        let wasRoot = true;

        if (record) {
            groupId = record.groupId;
            wasRoot = groupId === menuId;
        } else {
            /*
             * A half-created menu has its entry but no settings record: delete it as a root
             * without copies. Without the entry the menu does not exist.
             */
            const entryResult = await this.getMenu.execute({ menuId });
            if (entryResult.isFail()) {
                return Result.fail(entryResult.error);
            }
        }

        if (record && wasRoot) {
            const groupRecordsResult = await this.groupMembers.execute(groupId);
            if (groupRecordsResult.isFail()) {
                return Result.fail(groupRecordsResult.error);
            }
            const copyIds = groupRecordsResult.value
                .filter(item => item.menuId !== menuId)
                .map(item => item.menuId);
            if (copyIds.length > 0) {
                return Result.fail(new NavigationMenuHasCopiesError(menuId, copyIds));
            }
        }

        /*
         * The settings record is the retry anchor, so it is deleted last. Deleting the entry
         * and the group is idempotent: an earlier half-done attempt can be repeated.
         */
        const deleteMenuResult = await this.repository.execute(menuId);
        if (deleteMenuResult.isFail()) {
            return Result.fail(deleteMenuResult.error);
        }

        if (wasRoot) {
            const deleteGroupResult = await this.groups.delete(groupId);
            if (deleteGroupResult.isFail()) {
                return Result.fail(deleteGroupResult.error);
            }
        }

        if (record) {
            const deleteRecordResult = await this.settingsRecords.delete(menuId);
            if (deleteRecordResult.isFail()) {
                return Result.fail(deleteRecordResult.error);
            }
        }

        await this.eventPublisher.publish(
            new NavigationMenuAfterDeleteEvent({ menuId, groupId, wasRoot })
        );

        return Result.ok();
    }
}

export const DeleteMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteMenuUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        MenuSettingsRecordRepository,
        GroupMembersRepository,
        MenuGroupRepository,
        GetMenuRepository,
        DeleteMenuRepository,
        EventPublisher
    ]
});
