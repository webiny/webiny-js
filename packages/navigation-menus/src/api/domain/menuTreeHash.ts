import { createHash } from "crypto";
import stringify from "fast-json-stable-stringify";
import type { NavigationMenuNode } from "~/api/contracts/index.js";

export const menuTreeHash = (tree: NavigationMenuNode[]): string => {
    return createHash("sha256").update(stringify(tree)).digest("hex").slice(0, 32);
};
