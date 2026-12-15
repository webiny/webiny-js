import React from "react";
import { makeDecoratable } from "@webiny/react-composition";
import type { IObjectFieldVM } from "./abstractions.js";

export interface ListItemMetaProps {
    /** The list field the item is in. */
    field: IObjectFieldVM;
    index: number;
}

/**
 * Shown next to the title of an item of an object or dynamic zone list. Empty here: other apps
 * decorate it to mark the item, like the CMS does with what changed in it since another revision.
 */
export const ListItemMeta = makeDecoratable("FormListItemMeta", (_props: ListItemMetaProps) => {
    return null;
});

export interface ListAfterItemsProps {
    field: IObjectFieldVM;
}

/**
 * Shown after the items of an object or dynamic zone list, above its add button. Empty here:
 * other apps decorate it, like the CMS does with items removed since another revision.
 */
export const ListAfterItems = makeDecoratable(
    "FormListAfterItems",
    (_props: ListAfterItemsProps) => {
        return null;
    }
);

export interface ListItemFrameProps {
    field: IObjectFieldVM;
    index: number;
    children?: React.ReactNode;
}

/**
 * Around each item of an object or dynamic zone list. It renders the item unchanged here: other
 * apps decorate it to put something before or around the whole item, like the CMS does to line up
 * the items of two revisions.
 */
export const ListItemFrame = makeDecoratable(
    "FormListItemFrame",
    ({ children }: ListItemFrameProps) => {
        return <>{children}</>;
    }
);
