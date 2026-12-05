import type React from "react";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeDataFormProps } from "./NodeDataFormProps.js";

export interface NodeTypeConfig {
    type: string;
    icon?: React.ReactElement;
    description?: string;
    form?: React.ComponentType<NodeDataFormProps>;
    titleRequired?: (node: EditorNode) => boolean;
    linkless?: boolean;
    defaultData?: () => Record<string, unknown>;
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
    form?: React.ComponentType<NodeDataFormProps>;
    titleRequired?: (node: EditorNode) => boolean;
    linkless?: boolean;
    defaultData?: () => Record<string, unknown>;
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
