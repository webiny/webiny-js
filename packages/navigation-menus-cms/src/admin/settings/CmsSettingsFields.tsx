import React from "react";
import { NavigationMenusConfig } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import type { SettingContextInput } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { UrlTemplateSettingInput } from "@webiny/navigation-menus/admin/settingsFields/UrlTemplateSettingInput.js";
import { CmsPreviewContext } from "./CmsPreviewContext.js";
import { CmsCascadeKeys } from "./CmsCascadeKeys.js";

const previewContext = (input: SettingContextInput) => CmsPreviewContext.from(input).toContext();
const cascadeKeys = (input: SettingContextInput) => CmsCascadeKeys.from(input).toList();

const HALF_KEYS = ["cms.entryUrlTemplate", "cms.modelUrlTemplate"];

const KEYS = [
    "cms.entryUrlTemplate",
    "cms.modelUrlTemplate",
    "cms.models.*.entryUrlTemplate",
    "cms.models.*.modelUrlTemplate"
];

export const CmsSettingsFields = () => {
    return (
        <NavigationMenusConfig>
            {KEYS.map(key => (
                <NavigationMenusConfig.SettingsField
                    key={key}
                    settingKey={key}
                    input={UrlTemplateSettingInput}
                    previewContext={previewContext}
                    cascadeKeys={cascadeKeys}
                    columns={HALF_KEYS.includes(key) ? "half" : undefined}
                />
            ))}
        </NavigationMenusConfig>
    );
};
