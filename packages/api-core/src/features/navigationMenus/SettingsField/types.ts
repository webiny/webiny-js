import type { ZodType } from "zod";
import type { NavigationMenuNode } from "../NodeType/types.js";

export type NavigationSettingsLevel = "node" | "menu" | "language" | "global";

export interface NavigationSettingsFieldValidateInput {
    /** The concrete leaf key, e.g. "cms.models.article.entryUrlTemplate". */
    key: string;
    /** Already passed `schema`. */
    value: unknown;
    level: NavigationSettingsLevel;
    /** Language level only. */
    language?: string;
    /** Node level only: the node whose override this is. */
    node?: NavigationMenuNode;
}

export interface NavigationSettingsFieldIssue {
    /** Index into the inputs array. */
    index: number;
    severity: "error" | "warning";
    /**
     * Stable id the admin can act on. Only warnings reach the admin with this code:
     * errors are reported as `invalidSetting` with the field's `message`.
     */
    code: string;
    message: string;
}

export interface INavigationSettingsField {
    /** May contain "*" segments. */
    readonly key: string;
    readonly label: string;
    /** Settings page section, labelled by the contributing app. */
    readonly group: string;
    /** Help text under the field. */
    readonly description?: string;
    /** Synchronous. */
    readonly schema: ZodType;
    /** Called at most once per save, with every changed key of this field. */
    validate?(
        inputs: NavigationSettingsFieldValidateInput[]
    ): Promise<NavigationSettingsFieldIssue[]>;
}

export interface NavigationOverridableSetting {
    /** Key in node.overrides, e.g. "entryUrlTemplate". */
    overrideKey: string;
    /** Concrete leaf key it stands for at node level, e.g. "cms.entryUrlTemplate". */
    settingKey: string;
}

export interface NavigationSettingsLevelValues {
    level: NavigationSettingsLevel;
    /** Only keys with a field and a value that passed its schema. */
    values: Record<string, unknown>;
}

export interface NavigationResolvedSettings {
    /** Most specific first. */
    levels: NavigationSettingsLevelValues[];
    /** First level that has the key, else undefined. */
    value(key: string): unknown;
    source(key: string): NavigationSettingsLevel | undefined;
}
