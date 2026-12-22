import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { MenuTree } from "./MenuTree.js";
import { MenuTreeHash } from "./MenuTreeHash.js";
import type { NavigationMenu } from "./NavigationMenu.js";

/** Finds the trees language copies last synced from among the revisions of their source. */
export class RevisionTreeSearch {
    /**
     * Source trees (`toSourceTree`) of the revisions whose `MenuTreeHash` is one of `hashes`, keyed
     * by hash; a hash no revision has is absent. `revisions` are newest first: the most recent
     * revision with a hash is the one the copy synced from.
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
