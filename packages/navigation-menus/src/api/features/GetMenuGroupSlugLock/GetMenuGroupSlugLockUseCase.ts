import { Result } from "@webiny/feature/api";
import { GetMenuGroupSlugLockUseCase as UseCaseAbstraction } from "./abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuGroupSlugLock } from "~/api/features/MenuGroupSlugLock/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";

class GetMenuGroupSlugLockUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly slugLock: MenuGroupSlugLock.Interface
    ) {}

    async execute(groupId: string): Promise<Result<boolean, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canRead("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const locked = await this.slugLock.isLocked(groupId);
        return Result.ok(locked);
    }
}

export const GetMenuGroupSlugLockUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetMenuGroupSlugLockUseCaseImpl,
    dependencies: [NavigationMenuPermissions, MenuGroupSlugLock]
});
