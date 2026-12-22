import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { MenuTree } from "./MenuTree.js";
import { Sha256Hash } from "./Sha256Hash.js";

/** The hash of a menu tree's stable JSON. */
export class MenuTreeHash {
    private constructor(private readonly hash: string) {}

    static from(tree: NavigationMenuNode[]): MenuTreeHash {
        const comparable = MenuTree.withoutTargetTitles(tree);
        const hash = Sha256Hash.fromValue(comparable);
        return new MenuTreeHash(hash.prefix(32));
    }

    toString(): string {
        return this.hash;
    }
}
