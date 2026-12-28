import type { NavigationMenuNode } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";

export class CmsEntryListTitleDescription {
    private static readonly TEXT = "Shown only when entries appear as children.";

    private constructor(private readonly text: string | undefined) {}

    static from(node: NavigationMenuNode): CmsEntryListTitleDescription {
        if (node.expandPlacement === "inline") {
            return new CmsEntryListTitleDescription(undefined);
        }
        return new CmsEntryListTitleDescription(CmsEntryListTitleDescription.TEXT);
    }

    toText(): string | undefined {
        return this.text;
    }
}
