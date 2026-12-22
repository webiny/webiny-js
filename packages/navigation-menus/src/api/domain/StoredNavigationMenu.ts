import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { FlatNode } from "./FlatNodes.js";
import type { NavigationMenu } from "./NavigationMenu.js";

export type StoredNavigationMenuNode = FlatNode<NavigationMenuNode>;

/** A menu as storage holds it: a flat node list instead of the tree. */
export interface StoredNavigationMenu extends Omit<NavigationMenu, "tree"> {
    nodes: StoredNavigationMenuNode[];
}
