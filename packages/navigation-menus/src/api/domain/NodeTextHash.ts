import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { Sha256Hash } from "./Sha256Hash.js";

/** The hash of a node's translatable text: its title and translatable extension fields. */
export class NodeTextHash {
    private constructor(private readonly hash: string) {}

    static from(node: NavigationMenuNode, translatableFieldIds: string[]): NodeTextHash {
        const fields: Record<string, unknown> = {};
        for (const fieldId of translatableFieldIds) {
            if (fieldId in node.extensions) {
                fields[fieldId] = node.extensions[fieldId];
            }
        }
        const hash = Sha256Hash.fromValue({ title: node.title ?? "", fields });
        return new NodeTextHash(hash.prefix(32));
    }

    toString(): string {
        return this.hash;
    }
}
