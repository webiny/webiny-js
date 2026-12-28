import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { NavigationSettingsTransformer as TransformerAbstraction } from "./abstractions.js";
import type { NavigationSettings } from "~/api/domain/NavigationSettings.js";
import type { NavigationSettingsStorageValues } from "~/api/domain/NavigationSettings.js";
import type { NavigationSettingsValues } from "~/api/domain/settings.js";
import { SettingsStorageValue } from "~/api/domain/SettingsStorageValue.js";

type LanguageSettingsEntry = [string, NavigationSettingsValues];

class NavigationSettingsTransformerImpl implements TransformerAbstraction.Interface {
    public fromStorage(entry: CmsEntry<NavigationSettingsStorageValues>): NavigationSettings {
        const global = SettingsStorageValue.parseObject(entry.values.global);
        const rawLanguages = SettingsStorageValue.parseObject(entry.values.languages);
        const rawEntries = Object.entries(rawLanguages);
        const languageEntries = rawEntries.filter(
            (languageEntry): languageEntry is LanguageSettingsEntry =>
                SettingsStorageValue.isObject(languageEntry[1])
        );
        // `Object.fromEntries` defines own keys, so a "__proto__" key stays a plain key.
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
