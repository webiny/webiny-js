import type { SettingsLevelName } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { SettingsWarning } from "~/admin/domain/settings/SettingsWarning.js";

// A menu save warning as `SAVE_WARNINGS_SELECTION` reads it.
export interface MenuSaveWarningDto {
    level: SettingsLevelName;
    nodeId: string | null;
    key: string;
    code: string;
    message: string;
}

export class MenuSaveWarning {
    static fromDtos(warnings: MenuSaveWarningDto[] | null): SettingsWarning[] {
        // The API answers with no language on a menu warning: the menu is one language already.
        return (warnings ?? []).map(warning => ({ ...warning, language: null }));
    }
}
