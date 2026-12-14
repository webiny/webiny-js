import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { NavigationSettingsTransformer as TransformerAbstraction } from "./abstractions.js";
import type { NavigationSettings } from "~/api/domain/NavigationSettings.js";
import type { NavigationSettingsStorageValues } from "~/api/domain/NavigationSettings.js";
import type { NavigationSettingsValues } from "~/api/domain/settings.js";

type LanguageSettingsEntry = [string, NavigationSettingsValues];

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

const parseObject = (value: unknown): Record<string, unknown> => {
    // The storage layer may already hand over the parsed object.
    if (isObject(value)) {
        return value;
    }
    if (typeof value !== "string") {
        return {};
    }
    try {
        const parsed: unknown = JSON.parse(value);
        return isObject(parsed) ? parsed : {};
    } catch {
        return {};
    }
};

class NavigationSettingsTransformerImpl implements TransformerAbstraction.Interface {
    public fromStorage(entry: CmsEntry<NavigationSettingsStorageValues>): NavigationSettings {
        const global = parseObject(entry.values.global);
        const rawLanguages = parseObject(entry.values.languages);
        // `Object.fromEntries` defines own keys, so a "__proto__" key stays a plain key.
        const rawEntries = Object.entries(rawLanguages);
        const languageEntries = rawEntries.filter(
            (languageEntry): languageEntry is LanguageSettingsEntry => isObject(languageEntry[1])
        );
        const languages: Record<string, NavigationSettingsValues> =
            Object.fromEntries(languageEntries);
        return { global, languages };
    }

    public toStorage(settings: NavigationSettings): NavigationSettingsStorageValues {
        return {
            global: JSON.stringify(settings.global),
            languages: JSON.stringify(settings.languages)
        };
    }
}

export const NavigationSettingsTransformer = TransformerAbstraction.createImplementation({
    implementation: NavigationSettingsTransformerImpl,
    dependencies: []
});
