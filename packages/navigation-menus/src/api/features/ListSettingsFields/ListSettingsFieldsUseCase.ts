import { Result } from "@webiny/feature/api";
import { ListSettingsFieldsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { SettingsFieldRegistry } from "~/api/features/SettingsFieldRegistry/abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";

class ListSettingsFieldsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly fields: SettingsFieldRegistry.Interface
    ) {}

    async execute(): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        if (
            !(await this.permissions.canRead("menu")) &&
            !(await this.permissions.canRead("settings"))
        ) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }
        const items = this.fields.list().map(field => ({
            key: field.key,
            label: field.label,
            group: field.group,
            description: field.description
        }));
        return Result.ok(items);
    }
}

export const ListSettingsFieldsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListSettingsFieldsUseCaseImpl,
    dependencies: [NavigationMenuPermissions, SettingsFieldRegistry]
});
