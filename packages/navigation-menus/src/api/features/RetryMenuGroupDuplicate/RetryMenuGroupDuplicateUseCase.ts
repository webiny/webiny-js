import { Result } from "@webiny/feature/api";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { RetryMenuGroupDuplicateUseCase as UseCaseAbstraction } from "./abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import type { DuplicateGroupTaskInput } from "~/api/features/DuplicateGroupTask/types.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";
import { NAVIGATION_MENUS_DUPLICATE_GROUP_TASK } from "~/api/domain/constants.js";

class RetryMenuGroupDuplicateUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly groups: MenuGroupRepository.Interface,
        private readonly buildTaskStatus: BuildTaskStatus.Interface,
        private readonly taskService: TaskService.Interface
    ) {}

    async execute(groupId: string): Promise<Result<void, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canCreate("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const groupResult = await this.groups.get(groupId);
        if (groupResult.isFail()) {
            return Result.fail(groupResult.error);
        }
        const group = groupResult.value;
        if (!group) {
            return Result.fail(new NavigationMenuNotFoundError(groupId));
        }
        if (!group.duplicating) {
            return Result.fail(
                new NavigationMenuValidationError(
                    `Navigation menu group "${groupId}" is not being duplicated.`
                )
            );
        }

        if (group.duplicateTaskId && (await this.buildTaskStatus.isActive(group.duplicateTaskId))) {
            return Result.ok();
        }

        const triggered = await this.taskService.trigger<DuplicateGroupTaskInput>({
            definition: NAVIGATION_MENUS_DUPLICATE_GROUP_TASK,
            input: { groupId }
        });
        if (triggered.isFail()) {
            return Result.fail(NavigationMenuPersistenceError.from(triggered.error));
        }

        const updated = await this.groups.update(groupId, { duplicateTaskId: triggered.value.id });
        if (updated.isFail()) {
            return Result.fail(updated.error);
        }
        return Result.ok();
    }
}

export const RetryMenuGroupDuplicateUseCase = UseCaseAbstraction.createImplementation({
    implementation: RetryMenuGroupDuplicateUseCaseImpl,
    dependencies: [NavigationMenuPermissions, MenuGroupRepository, BuildTaskStatus, TaskService]
});
