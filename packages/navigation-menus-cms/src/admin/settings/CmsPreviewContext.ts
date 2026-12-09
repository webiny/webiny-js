import type { SettingContextInput } from "@webiny/navigation-menus/admin/config/SettingContextInput.js";
import { parseCmsSettingKey } from "./parseCmsSettingKey.js";

/** The context a URL template of the CMS bridge is previewed and completed with. */
export class CmsPreviewContext {
    private constructor(private readonly context: Record<string, unknown> | null) {}

    static from(input: SettingContextInput): CmsPreviewContext {
        const key = parseCmsSettingKey(input.settingKey);
        if (!key) {
            return new CmsPreviewContext(null);
        }
        if (key.modelId !== null) {
            return new CmsPreviewContext(
                CmsPreviewContext.withLanguage({ modelId: key.modelId }, input.language)
            );
        }
        const { node } = input;
        if (input.level !== "node" || !node) {
            return new CmsPreviewContext(null);
        }
        const { modelId, entryId } = node.data;
        if (typeof modelId !== "string" || modelId === "") {
            return new CmsPreviewContext(null);
        }
        const context: Record<string, unknown> = { modelId };
        if (node.type === "cmsEntry" && typeof entryId === "string" && entryId !== "") {
            context.entryId = entryId;
        }
        return new CmsPreviewContext(CmsPreviewContext.withLanguage(context, input.language));
    }

    private static withLanguage(
        context: Record<string, unknown>,
        language: string | null
    ): Record<string, unknown> {
        return language === null ? context : { ...context, language };
    }

    toContext(): Record<string, unknown> | null {
        return this.context;
    }
}
