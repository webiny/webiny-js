import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { MappedNode } from "./MappedNodeData.js";
import { MenuValue } from "./MenuValue.js";

/** The title of a language copy node's target. */
export class CopyTargetTitle {
    /** The copy node's `targetTitle`; undefined = none. */
    static of(
        sourceNode: NavigationMenuNode,
        mapped: MappedNode | null | undefined
    ): string | undefined {
        // Other data is another target, so the source's title would be in the wrong language.
        if (!mapped || MenuValue.equals(mapped.data, sourceNode.data)) {
            return sourceNode.targetTitle;
        }
        return mapped.title;
    }
}
