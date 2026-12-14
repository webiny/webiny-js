import { createHash } from "crypto";
import stringify from "fast-json-stable-stringify";
import type { NavigationMenuNode } from "~/api/contracts/index.js";

export const menuTreeHash = (tree: NavigationMenuNode[]): string => {
    const stable = stringify(tree);
    return createHash("sha256").update(stable).digest("hex").slice(0, 32);
};
