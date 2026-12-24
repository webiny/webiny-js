import type { NavigationMenuNode } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";

export class WbPageListTitleDescription {
    private static readonly TEXT = "Shown only when pages appear as children.";

    private constructor(private readonly text: string | undefined) {}

    static from(node: NavigationMenuNode): WbPageListTitleDescription {
        if (node.expandPlacement === "inline") {
            return new WbPageListTitleDescription(undefined);
        }
        return new WbPageListTitleDescription(WbPageListTitleDescription.TEXT);
    }

    toText(): string | undefined {
        return this.text;
    }
}
