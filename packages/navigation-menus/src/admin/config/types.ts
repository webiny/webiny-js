import type React from "react";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeDataFormProps } from "./NodeDataFormProps.js";
import type { SettingInputProps } from "./SettingInputProps.js";
import type { SettingContextInput } from "./SettingContextInput.js";

export interface NodeTypeConfig {
    type: string;
    icon?: React.ReactElement;
    description?: string;
    form?: React.ComponentType<NodeDataFormProps>;
    leadForm?: React.ComponentType<NodeDataFormProps>;
    pickText?: string;
    titleRequired?: (node: EditorNode) => boolean;
    linkless?: boolean;
    defaultData?: () => Record<string, unknown>;
    placementLabel?: string;
    titleDescription?: (node: EditorNode) => string | undefined;
    titleFallbackTag?: string;
    itemNoun?: string;
    fieldLabels?: string[];
}

export interface SettingsFieldConfig {
    key: string;
    input?: React.ComponentType<SettingInputProps>;
    emptyValue?: unknown;
    previewContext?: (input: SettingContextInput) => Record<string, unknown> | null;
    cascadeKeys?: (input: SettingContextInput) => string[];
    columns?: "half";
    valueLabels?: Record<string, string>;
}

export interface NodeTypeProps extends NodeTypeConfig {
    remove?: boolean;
    before?: string;
    after?: string;
}

export interface SettingsFieldProps extends Omit<SettingsFieldConfig, "key"> {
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
