export interface ListTitleRequirementNode {
    expandPlacement?: "children" | "inline";
}

/** A list node needs a title unless its rows are placed inline. */
export class ListTitleRequirement {
    static for(node: ListTitleRequirementNode): boolean {
        return node.expandPlacement !== "inline";
    }
}
