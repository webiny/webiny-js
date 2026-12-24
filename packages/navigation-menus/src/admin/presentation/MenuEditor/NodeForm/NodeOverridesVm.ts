import type { SettingRowVm } from "~/admin/presentation/Settings/SettingRowVm.js";
import type { MissingSetting } from "./MissingSetting.js";

export interface NodeOverridesVm {
    loading: boolean;
    error: string | null;
    rows: SettingRowVm[];
    missing: MissingSetting[];
    canOpenSettings: boolean;
}
