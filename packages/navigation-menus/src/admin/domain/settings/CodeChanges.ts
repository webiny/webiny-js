import type { CodeChangePart } from "./CodeChangePart.js";

export interface CodeChanges {
    builtMenus: number;
    outdatedMenus: number;
    changes: CodeChangePart[];
    truncated: boolean;
}
