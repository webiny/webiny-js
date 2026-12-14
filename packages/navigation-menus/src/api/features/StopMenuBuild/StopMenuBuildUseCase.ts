import { Result } from "@webiny/feature/api";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { StopMenuBuildUseCase as UseCaseAbstraction } from "./abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuGroupOwnerPatch } from "~/api/domain/NavigationMenuGroupOwner.js";

class StopMenuBuildUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly owners: GroupOwnerRepository.Interface,
        private readonly requests: GroupRequestRepository.Interface,
        private readonly taskService: TaskService.Interface,
        private readonly logger: Logger.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<void, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canEdit("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const recordResult = await this.settingsRecords.get(input.menuId);
        if (recordResult.isFail()) {
            return Result.fail(recordResult.error);
        }
        if (!recordResult.value) {
            return Result.fail(new NavigationMenuNotFoundError(input.menuId));
        }
        const groupKey = recordResult.value.groupId;

        const ownerResult = await this.owners.get(groupKey);
        if (ownerResult.isFail()) {
            return Result.fail(NavigationMenuPersistenceError.from(ownerResult.error));
        }
        const owner = ownerResult.value;
        if (!owner || !owner.ownerToken) {
            return Result.ok();
        }

        const requestResult = await this.requests.get(groupKey);
        if (requestResult.isFail()) {
            return Result.fail(NavigationMenuPersistenceError.from(requestResult.error));
        }

        // The stopped request tells a stopped build from one that did not finish.
        const patch: NavigationMenuGroupOwnerPatch = { ownerToken: null, buildTaskId: null };
        if (requestResult.value) {
            patch.stoppedRequestId = requestResult.value.requestId;
        }

        const released = await this.owners.update(groupKey, patch, owner.ownerToken);
        if (released.isFail()) {
            return Result.fail(NavigationMenuPersistenceError.from(released.error));
        }

        if (owner.buildTaskId) {
            const aborted = await this.taskService.abort({ id: owner.buildTaskId });
            if (aborted.isFail()) {
                this.logger.error(
                    { error: aborted.error, taskId: owner.buildTaskId },
                    "Could not abort the navigation menu build task."
                );
            }
        }

        return Result.ok();
    }
}

export const StopMenuBuildUseCase = UseCaseAbstraction.createImplementation({
    implementation: StopMenuBuildUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        MenuSettingsRecordRepository,
        GroupOwnerRepository,
        GroupRequestRepository,
        TaskService,
        Logger
    ]
});
