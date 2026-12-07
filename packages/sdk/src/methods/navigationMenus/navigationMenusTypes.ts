export interface NavigationMenuNode<TExtensions = Record<string, unknown>> {
    id: string;
    parentId: string | null;
    type: string;
    title: string;
    url: string | null;
    path: string | null;
    openIn?: "self" | "blank";
    generated: boolean;
    extensions: TExtensions;
}

export interface NavigationMenu<TExtensions = Record<string, unknown>> {
    slug: string;
    language?: string;
    nodes: NavigationMenuNode<TExtensions>[];
}

export interface NavigationMenuTreeNode<TExtensions = Record<string, unknown>> extends Omit<
    NavigationMenuNode<TExtensions>,
    "parentId"
> {
    children: NavigationMenuTreeNode<TExtensions>[];
}

export interface NavigationMenuTree<TExtensions = Record<string, unknown>> {
    slug: string;
    language?: string;
    nodes: NavigationMenuTreeNode<TExtensions>[];
}
