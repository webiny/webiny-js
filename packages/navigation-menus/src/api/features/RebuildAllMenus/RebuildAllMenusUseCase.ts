import { Result } from "@webiny/feature/api";
import { RebuildAllMenusUseCase as UseCaseAbstraction } from "./abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { REBUILD_ALL_GROUP_KEY } from "~/api/domain/constants.js";

class RebuildAllMenusUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface
    ) {}

    async execute(): Promise<Result<void, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canEdit("settings"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const triggered = await this.triggerGroupBuild.execute({
            groupKeys: [REBUILD_ALL_GROUP_KEY]
        });
        if (triggered.isFail()) {
            return Result.fail(triggered.error);
        }

        return Result.ok();
    }
}

export const RebuildAllMenusUseCase = UseCaseAbstraction.createImplementation({
    implementation: RebuildAllMenusUseCaseImpl,
    dependencies: [NavigationMenuPermissions, TriggerGroupBuild]
});
