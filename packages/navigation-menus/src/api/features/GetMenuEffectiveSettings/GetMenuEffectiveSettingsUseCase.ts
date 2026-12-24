import { Result } from "@webiny/feature/api";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions/index.js";
import { GetNavigationSettingsBySystemUseCase } from "~/api/features/GetNavigationSettingsBySystem/abstractions.js";
import { SettingsCascade } from "~/api/features/SettingsCascade/abstractions.js";
import { GetMenuEffectiveSettingsUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { EffectiveSettingValue } from "./abstractions.js";

class GetMenuEffectiveSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly getMenu: GetMenuUseCase.Interface,
        private readonly getSettings: GetNavigationSettingsBySystemUseCase.Interface,
        private readonly cascade: SettingsCascade.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        const menuResult = await this.getMenu.execute({
            menuId: input.menuId,
            revision: input.revision
        });
        if (menuResult.isFail()) {
            return Result.fail(menuResult.error);
        }
        const { menu } = menuResult.value;

        const settingsResult = await this.getSettings.execute();
        if (settingsResult.isFail()) {
            return Result.fail(settingsResult.error);
        }

        const resolved = this.cascade.forMenu({
            settings: settingsResult.value,
            menuSettings: menu.settings,
            language: menu.language
        });

        const keys = new Set<string>();
        for (const level of resolved.levels) {
            for (const key of Object.keys(level.values)) {
                keys.add(key);
            }
        }

        const values: EffectiveSettingValue[] = [];
        for (const key of [...keys].sort()) {
            values.push({
                key,
                value: resolved.value(key),
                source: resolved.source(key)!
            });
        }

        return Result.ok({ values, levels: resolved.levels });
    }
}

export const GetMenuEffectiveSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetMenuEffectiveSettingsUseCaseImpl,
    dependencies: [GetMenuUseCase, GetNavigationSettingsBySystemUseCase, SettingsCascade]
});
