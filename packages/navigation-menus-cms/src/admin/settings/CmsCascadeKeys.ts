import type { SettingContextInput } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { CmsSettingKey } from "./CmsSettingKey.js";

// Same order as the API (`CmsUrlTemplatePicker`): most specific first.
export class CmsCascadeKeys {
    private constructor(private readonly keys: string[]) {}

    static from(input: SettingContextInput): CmsCascadeKeys {
        const { settingKey } = input;
        const key = CmsSettingKey.parse(settingKey);
        if (!key) {
            return new CmsCascadeKeys([settingKey]);
        }
        const defaultKey = `cms.${key.kind}UrlTemplate`;
        if (key.modelId !== null) {
            return new CmsCascadeKeys([settingKey, defaultKey]);
        }
        const modelId = input.node?.data.modelId;
        if (input.level === "node" && typeof modelId === "string" && modelId !== "") {
            return new CmsCascadeKeys([`cms.models.${modelId}.${key.kind}UrlTemplate`, defaultKey]);
        }
        return new CmsCascadeKeys([settingKey]);
    }

    toList(): string[] {
        return [...this.keys];
    }
}
