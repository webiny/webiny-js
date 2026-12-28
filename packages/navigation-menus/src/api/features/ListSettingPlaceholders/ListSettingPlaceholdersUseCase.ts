import { Result } from "@webiny/feature/api";
import { ListSettingPlaceholdersUseCase as UseCaseAbstraction } from "./abstractions.js";
import { SettingsFieldRegistry } from "~/api/features/SettingsFieldRegistry/abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { SettingFieldContext } from "~/api/domain/SettingFieldContext.js";
import { SettingsKey } from "~/api/contracts/index.js";

class ListSettingPlaceholdersUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly fields: SettingsFieldRegistry.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        if (
            !(await this.permissions.canRead("menu")) &&
            !(await this.permissions.canRead("settings"))
        ) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }
        const field = SettingsKey.isValid(input.key) ? this.fields.find(input.key) : undefined;
        if (!field?.placeholders) {
            return Result.fail(new NavigationMenuNotFoundError(input.key));
        }
        try {
            const context = SettingFieldContext.from(input.context).toRecord();
            const placeholders = await field.placeholders({ key: input.key, context });
            const items = placeholders.map(placeholder => ({
                key: placeholder.name,
                label: placeholder.label,
                kind: placeholder.kind,
                uniquePerEntry: placeholder.uniquePerEntry ?? false,
                warning: placeholder.warning ?? null
            }));
            return Result.ok(items);
        } catch (error) {
            return Result.fail(error);
        }
    }
}

export const ListSettingPlaceholdersUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListSettingPlaceholdersUseCaseImpl,
    dependencies: [NavigationMenuPermissions, SettingsFieldRegistry]
});
