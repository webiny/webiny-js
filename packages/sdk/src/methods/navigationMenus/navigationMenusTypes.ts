// Add your own node types with module augmentation of `@webiny/sdk`.
export interface NavigationMenuNodeTypes {
    group: true;
    external: true;
    wbPage: true;
    wbPageList: true;
    cmsEntry: true;
    cmsModel: true;
    cmsEntryList: true;
}

// Any string is allowed: the API can return types this code does not know. The intersection keeps autocomplete.
export type NavigationMenuNodeType = keyof NavigationMenuNodeTypes | (string & {});

export interface NavigationMenuNode<TExtensions = Record<string, unknown>> {
    id: string;
    parentId: string | null;
    type: NavigationMenuNodeType;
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
