import type { NavigationMenuNode } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";

export class CmsLinkTitleDescription {
    private static readonly ENTRY_TEXT =
        "Empty, so it shows the entry's title. Type to use a different one in this menu.";
    private static readonly MODEL_TEXT =
        "Empty, so it shows the model's name. Type to use a different one in this menu.";

    private constructor(private readonly text: string | undefined) {}

    static forEntry(node: NavigationMenuNode): CmsLinkTitleDescription {
        return CmsLinkTitleDescription.from(node, CmsLinkTitleDescription.ENTRY_TEXT);
    }

    static forModel(node: NavigationMenuNode): CmsLinkTitleDescription {
        return CmsLinkTitleDescription.from(node, CmsLinkTitleDescription.MODEL_TEXT);
    }

    private static from(node: NavigationMenuNode, text: string): CmsLinkTitleDescription {
        if (node.title) {
            return new CmsLinkTitleDescription(undefined);
        }
        return new CmsLinkTitleDescription(text);
    }

    toText(): string | undefined {
        return this.text;
    }
}
