import type React from "react";

export interface NodeTypeConfig {
    type: string;
    icon?: React.ReactElement;
    description?: string;
}

export interface SettingsFieldConfig {
    /**
     * Exact settings key, or a key with `*` segments, as the API settings keys.
     */
    key: string;
}

export interface NodeTypeProps {
    type: string;
    icon?: React.ReactElement;
    description?: string;
    remove?: boolean;
    before?: string;
    after?: string;
}

export interface SettingsFieldProps {
    settingKey: string;
    remove?: boolean;
}

export interface NavigationMenusConfigData {
    nodeTypes: NodeTypeConfig[];
    settingsFields: SettingsFieldConfig[];
}

export interface NavigationMenusConfigProps {
    children: React.ReactNode;
}

export interface NodeTypeDecoratorProps {
    type: string;
}

export interface SettingsFieldDecoratorProps {
    settingKey: string;
}
