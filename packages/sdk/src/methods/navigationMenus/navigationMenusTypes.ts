export interface NavigationMenuNode {
    id: string;
    type: string;
    title: string;
    url: string | null;
    path: string | null;
    openIn?: "self" | "blank";
    generated: boolean;
    extensions?: Record<string, unknown>;
    children: NavigationMenuNode[];
}

export interface NavigationMenu {
    slug: string;
    language?: string;
    nodes: NavigationMenuNode[];
}

export interface NavigationMenuFlatNode extends Omit<NavigationMenuNode, "children"> {
    parentId: string | null;
}

export interface NavigationMenuFlat {
    slug: string;
    language?: string | null;
    nodes: NavigationMenuFlatNode[];
}
