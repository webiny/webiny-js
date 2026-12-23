import type { NavigationMenuNode } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";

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

    toText(): string | undefined {
        return this.text;
    }
}
