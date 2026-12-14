import type { SettingRowVm } from "../../Settings/SettingRowVm.js";
import type { MissingSetting } from "./MissingSetting.js";

/** The node form's URL overrides section. */
export interface NodeOverridesVm {
    /** The menu settings context is loading; the section shows once it has loaded. */
    loading: boolean;
    error: string | null;
    /** One row per overridable setting; `key` is the `overrideKey`. */
    rows: SettingRowVm[];
    /** The settings with nothing set anywhere, the node included. */
    missing: MissingSetting[];
    /** `MenuEditorVm.canReadSettings`: the missing Alert offers "Open settings". */
    canOpenSettings: boolean;
}
