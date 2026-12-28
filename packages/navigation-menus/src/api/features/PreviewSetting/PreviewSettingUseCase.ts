import { Result } from "@webiny/feature/api";
import { PreviewSettingUseCase as UseCaseAbstraction } from "./abstractions.js";
import { SettingsFieldRegistry } from "~/api/features/SettingsFieldRegistry/abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { SettingFieldContext } from "~/api/domain/SettingFieldContext.js";
import { SettingsKey } from "~/api/contracts/index.js";

class PreviewSettingUseCaseImpl implements UseCaseAbstraction.Interface {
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
        if (!field?.preview) {
            return Result.fail(new NavigationMenuNotFoundError(input.key));
        }
        const parsed = field.schema.safeParse(input.value);
        if (!parsed.success) {
            return Result.ok({
                reason: "invalidTemplate",
                errors: [parsed.error.issues[0]?.message ?? "Invalid value."],
                warnings: []
            });
        }
        if (typeof parsed.data !== "string") {
            return Result.ok({
                reason: "invalidTemplate",
                errors: ["Invalid value."],
                warnings: []
            });
        }
        try {
            const context = SettingFieldContext.from(input.context).toRecord();
            const preview = await field.preview({
                key: input.key,
                value: parsed.data,
                context
            });
            return Result.ok(preview);
        } catch (error) {
            return Result.fail(error);
        }
    }
}

export const PreviewSettingUseCase = UseCaseAbstraction.createImplementation({
    implementation: PreviewSettingUseCaseImpl,
    dependencies: [NavigationMenuPermissions, SettingsFieldRegistry]
});
