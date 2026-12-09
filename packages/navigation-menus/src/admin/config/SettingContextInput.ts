import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { SettingsLevelName } from "~/admin/domain/settings/SettingsLevelValues.js";

export interface SettingContextInput {
    settingKey: string;
    level: SettingsLevelName;
    language: string | null;
    node: EditorNode | null;
}
