import type { SettingRowVm } from "../../Settings/SettingRowVm.js";

/** The node form's URL overrides section (plan 7d Decision 8). */
export interface NodeOverridesVm {
    /** The menu settings context is loading; the section shows once it has loaded. */
    loading: boolean;
    error: string | null;
    /** One row per overridable setting; `key` is the `overrideKey`. */
    rows: SettingRowVm[];
    /** The field labels of the settings with nothing set anywhere, the node included. */
    missing: string[];
    /** `MenuEditorVm.canReadSettings`: the missing Alert offers "Open settings". */
    canOpenSettings: boolean;
}
