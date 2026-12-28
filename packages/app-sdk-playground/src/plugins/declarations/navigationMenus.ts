// Navigation menus SDK type declarations.
export const NAVIGATION_MENUS_DECLARATIONS = `
type SdkNavigationMenuNodeType =
    | "group"
    | "external"
    | "wbPage"
    | "wbPageList"
    | "cmsEntry"
    | "cmsModel"
    | "cmsEntryList"
    | (string & {});

interface SdkNavigationMenuNode<TExtensions = Record<string, unknown>> {
    /** Unique node ID. */
    id: string;
    /** ID of the parent node, null at the top level. */
    parentId: string | null;
    /** Node type. Extensions can add their own. */
    type: SdkNavigationMenuNodeType;
    /** Title to show. */
    title: string;
    /** Full URL, null when the node has no link. */
    url: string | null;
    /** URL without the domain, null when the node has no link. */
    path: string | null;
    /** Where the link opens. */
    openIn?: "self" | "blank";
    /** Whether the node comes from a list node (e.g. a page list). */
    generated: boolean;
    /** Values of the requested extension fields. */
    extensions: TExtensions;
}

interface SdkNavigationMenu<TExtensions = Record<string, unknown>> {
    /** Menu identifier. */
    slug: string;
    /** Language code of the menu. */
    language?: string;
    /** All nodes as a flat list. */
    nodes: SdkNavigationMenuNode<TExtensions>[];
}

interface SdkNavigationMenuTreeNode<TExtensions = Record<string, unknown>>
    extends Omit<SdkNavigationMenuNode<TExtensions>, "parentId"> {
    /** Child nodes. */
    children: SdkNavigationMenuTreeNode<TExtensions>[];
}

interface SdkNavigationMenuTree<TExtensions = Record<string, unknown>> {
    /** Menu identifier. */
    slug: string;
    /** Language code of the menu. */
    language?: string;
    /** Top level nodes with their children. */
    nodes: SdkNavigationMenuTreeNode<TExtensions>[];
}

interface SdkGetNavigationMenuParams {
    /** Menu identifier. */
    slug: string;
    /** Language code (e.g. "en-us"). */
    language?: string;
    /** Extension fields to select on every node (e.g. ["icon"]). */
    extensionFields?: string[];
}

interface SdkNavigationMenus {
    /** Get a built menu with its nodes as a flat list. */
    getNavigationMenu<TExtensions = Record<string, unknown>>(
        params: SdkGetNavigationMenuParams
    ): Promise<SdkResult<SdkNavigationMenu<TExtensions>, SdkError>>;

    /** Get a built menu with its nodes as a tree. */
    getNavigationMenuTree<TExtensions = Record<string, unknown>>(
        params: SdkGetNavigationMenuParams
    ): Promise<SdkResult<SdkNavigationMenuTree<TExtensions>, SdkError>>;
}
`;
