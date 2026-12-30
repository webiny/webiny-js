export interface ListTitleRequirementNode {
    expandPlacement?: "children" | "inline";
}

export class ListTitleRequirement {
    static for(node: ListTitleRequirementNode): boolean {
        return node.expandPlacement !== "inline";
    }
}
