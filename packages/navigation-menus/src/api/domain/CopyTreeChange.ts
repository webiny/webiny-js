import type { NavigationMenuNode } from "~/api/contracts/index.js";

export interface CopyTreeChange {
    tree: NavigationMenuNode[];
    changed: boolean;
}
