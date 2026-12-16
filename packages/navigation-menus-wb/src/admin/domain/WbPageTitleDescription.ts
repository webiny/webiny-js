import type { NavigationMenuNode } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";

/** The hint under a `wbPage` node's title while it is empty and the page's title shows. */
export class WbPageTitleDescription {
    private static readonly TEXT =
        "Empty, so it shows the page's title. Type to use a different one in this menu.";

    private constructor(private readonly text: string | undefined) {}

    static from(node: NavigationMenuNode): WbPageTitleDescription {
        if (node.title) {
            return new WbPageTitleDescription(undefined);
        }
        return new WbPageTitleDescription(WbPageTitleDescription.TEXT);
    }

    /** `undefined` when the node has its own title. */
    toText(): string | undefined {
        return this.text;
    }
}
