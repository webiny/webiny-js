import { Result } from "@webiny/feature/api";
import { GetMenuGroupDuplicateStatusUseCase as UseCaseAbstraction } from "./abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { GroupMembersRepository } from "~/api/features/GroupMembers/abstractions.js";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";

class GetMenuGroupDuplicateStatusUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly groups: MenuGroupRepository.Interface,
        private readonly groupMembers: GroupMembersRepository.Interface,
        private readonly buildTaskStatus: BuildTaskStatus.Interface
    ) {}

    async execute(
        groupId: string
    ): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canRead("menu"))) {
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

        const createdResult = await this.groupMembers.execute(groupId);
        if (createdResult.isFail()) {
            return Result.fail(createdResult.error);
        }
        const created = createdResult.value.length;

        let total = created;
        if (group.duplicateOf) {
            const totalResult = await this.groupMembers.execute(group.duplicateOf);
            if (totalResult.isFail()) {
                return Result.fail(totalResult.error);
            }
            total = totalResult.value.length;
        }

        const running =
            group.duplicating &&
            !!group.duplicateTaskId &&
            (await this.buildTaskStatus.isActive(group.duplicateTaskId));

        return Result.ok({ duplicating: group.duplicating, running, created, total });
    }
}

export const GetMenuGroupDuplicateStatusUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetMenuGroupDuplicateStatusUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        MenuGroupRepository,
        GroupMembersRepository,
        BuildTaskStatus
    ]
});
