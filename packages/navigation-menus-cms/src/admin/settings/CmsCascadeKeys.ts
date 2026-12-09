import type { SettingContextInput } from "@webiny/navigation-menus/admin/config/SettingContextInput.js";
import { parseCmsSettingKey } from "./parseCmsSettingKey.js";

/**
 * The keys a CMS URL template row checks at each level, most specific first: the model's template,
 * then the default (the API's rule, `pickCmsUrlTemplate`).
 */
export class CmsCascadeKeys {
    private constructor(private readonly keys: string[]) {}

    static from(input: SettingContextInput): CmsCascadeKeys {
        const { settingKey } = input;
        const key = parseCmsSettingKey(settingKey);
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
