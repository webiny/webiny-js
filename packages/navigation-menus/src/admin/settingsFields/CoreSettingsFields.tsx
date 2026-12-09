import React from "react";
import { NavigationMenusConfig } from "~/admin/config/NavigationMenusConfig.js";
import { TextSettingInput } from "./TextSettingInput.js";
import { TrailingSlashSettingInput } from "./TrailingSlashSettingInput.js";

export const CoreSettingsFields = () => {
    return (
        <NavigationMenusConfig>
            <NavigationMenusConfig.SettingsField settingKey={"baseUrl"} input={TextSettingInput} />
            <NavigationMenusConfig.SettingsField
                settingKey={"trailingSlash"}
                input={TrailingSlashSettingInput}
                emptyValue={"leave"}
            />
        </NavigationMenusConfig>
    );
};
