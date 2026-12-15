import { Result } from "@webiny/feature/api";
import { GetNavigationSettingsRepository } from "./abstractions/index.js";
import { GetNavigationSettingsUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationSettingsHash } from "~/api/domain/NavigationSettingsHash.js";
import type { NavigationSettingsState } from "~/api/domain/NavigationSettings.js";

class GetNavigationSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly repository: GetNavigationSettingsRepository.Interface
    ) {}

    async execute(): Promise<Result<NavigationSettingsState, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canRead("settings"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const result = await this.repository.execute();
        if (result.isFail()) {
            return Result.fail(result.error);
        }

        return Result.ok({
            settings: result.value,
            hash: NavigationSettingsHash.from(result.value).toString()
        });
    }
}

export const GetNavigationSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetNavigationSettingsUseCaseImpl,
    dependencies: [NavigationMenuPermissions, GetNavigationSettingsRepository]
});
