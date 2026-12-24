import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { MenuTree } from "./MenuTree.js";
import { MenuTreeHash } from "./MenuTreeHash.js";
import type { NavigationMenu } from "./NavigationMenu.js";

export class RevisionTreeSearch {
    /*
     * `revisions` are newest first: the most recent one with a hash is the one the copy synced
     * from.
     */
    static byHashes(
        revisions: NavigationMenu[],
        hashes: string[]
    ): Map<string, NavigationMenuNode[]> {
        const found = new Map<string, NavigationMenuNode[]>();
        const wanted = new Set(hashes);
        for (const revision of revisions) {
            if (found.size === wanted.size) {
                break;
            }
            const tree = MenuTree.toSourceTree(revision.tree);
            const hash = MenuTreeHash.from(tree).toString();
            if (wanted.has(hash) && !found.has(hash)) {
                found.set(hash, tree);
            }
        }
        return found;
    }
}
