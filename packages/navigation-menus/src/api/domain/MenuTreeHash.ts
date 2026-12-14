import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { Sha256Hash } from "./Sha256Hash.js";

/** The hash of a menu tree's stable JSON. */
export class MenuTreeHash {
    private constructor(private readonly hash: string) {}

    static from(tree: NavigationMenuNode[]): MenuTreeHash {
        const hash = Sha256Hash.fromValue(tree);
        return new MenuTreeHash(hash.prefix(32));
    }

    toString(): string {
        return this.hash;
    }
}
