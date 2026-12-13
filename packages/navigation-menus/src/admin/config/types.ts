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
    /**
     * A form right after the Node type select, before Title and placement; the same props as
     * `form`.
     */
    leadForm?: React.ComponentType<NodeDataFormProps>;
    /** The not-live action's text ("Pick a page"); the action focuses the type's picker. */
    pickText?: string;
    titleRequired?: (node: EditorNode) => boolean;
    linkless?: boolean;
    defaultData?: () => Record<string, unknown>;
    /** The placement control's label ("Show pages"); only for a type that expands. */
    placementLabel?: string;
    /** The Title field description, the inherited title included. */
    titleDescription?: (node: EditorNode) => string | undefined;
    /** The Title tag while the title is empty ("Uses page title"); for a link type. */
    titleFallbackTag?: string;
    /** What a list type lists ("pages"). */
    itemNoun?: string;
    /** The labels of the fields a type change clears ("URL"), listed in the confirm dialog. */
    fieldLabels?: string[];
}

export interface SettingsFieldConfig {
    /**
     * Exact settings key, or a key with `*` segments, as the API settings keys.
     */
    key: string;
    /** The input for the value; the text input without it. */
    input?: React.ComponentType<SettingInputProps>;
    /** The value a field shows while no level holds one (default `""`). */
    emptyValue?: unknown;
    /** The context the API preview and placeholders read (default `null`). */
    previewContext?: (input: SettingContextInput) => Record<string, unknown> | null;
    /** The keys a row checks at each level, most specific first (default `[settingKey]`). */
    cascadeKeys?: (input: SettingContextInput) => string[];
    /**
     * `half`: with the next `half` field it sits side by side, on the settings page only. A lone
     * `half` renders full width.
     */
    columns?: "half";
    /** Value to label: texts that print a value show its label (the select's option labels). */
    valueLabels?: Record<string, string>;
}

export interface NodeTypeProps {
    type: string;
    icon?: React.ReactElement;
    description?: string;
    form?: React.ComponentType<NodeDataFormProps>;
    /**
     * A form right after the Node type select, before Title and placement; the same props as
     * `form`.
     */
    leadForm?: React.ComponentType<NodeDataFormProps>;
    /** The not-live action's text ("Pick a page"); the action focuses the type's picker. */
    pickText?: string;
    titleRequired?: (node: EditorNode) => boolean;
    linkless?: boolean;
    defaultData?: () => Record<string, unknown>;
    /** The placement control's label ("Show pages"); only for a type that expands. */
    placementLabel?: string;
    /** The Title field description, the inherited title included. */
    titleDescription?: (node: EditorNode) => string | undefined;
    /** The Title tag while the title is empty ("Uses page title"); for a link type. */
    titleFallbackTag?: string;
    /** What a list type lists ("pages"). */
    itemNoun?: string;
    /** The labels of the fields a type change clears ("URL"), listed in the confirm dialog. */
    fieldLabels?: string[];
    remove?: boolean;
    before?: string;
    after?: string;
}

export interface SettingsFieldProps {
    settingKey: string;
    input?: React.ComponentType<SettingInputProps>;
    emptyValue?: unknown;
    previewContext?: (input: SettingContextInput) => Record<string, unknown> | null;
    cascadeKeys?: (input: SettingContextInput) => string[];
    /**
     * `half`: with the next `half` field it sits side by side, on the settings page only. A lone
     * `half` renders full width.
     */
    columns?: "half";
    /** Value to label: texts that print a value show its label (the select's option labels). */
    valueLabels?: Record<string, string>;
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
