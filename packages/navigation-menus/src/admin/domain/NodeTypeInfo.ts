import type { OverridableSetting } from "./OverridableSetting.js";

export interface NodeTypeInfo {
    type: string;
    label: string;
    group: string | null;
    languageAware: boolean;
    expands: boolean;
    overridableSettings: OverridableSetting[];
}
