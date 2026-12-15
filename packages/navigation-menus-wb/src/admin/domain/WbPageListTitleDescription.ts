import type { NavigationMenuNode } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";

/** The hint under a `wbPageList` node's title: the title shows only above pages placed as children. */
export class WbPageListTitleDescription {
    private static readonly TEXT = "Shown only when pages appear as children.";

    private constructor(private readonly text: string | undefined) {}

    static from(node: NavigationMenuNode): WbPageListTitleDescription {
        if (node.expandPlacement === "inline") {
            return new WbPageListTitleDescription(undefined);
        }
        return new WbPageListTitleDescription(WbPageListTitleDescription.TEXT);
    }

    /** `undefined` when the pages are placed inline. */
    toText(): string | undefined {
        return this.text;
    }
}
