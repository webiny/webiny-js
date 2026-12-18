import React from "react";
import { cn } from "@webiny/admin-ui";

interface AnchorProps {
    /** The same on both sides: see `anchorKey`. */
    anchor: string;
    /** For a placeholder of an item that is on the other side only: it takes that item's height. */
    fill?: boolean;
    className?: string;
    children?: React.ReactNode;
    /** Other attributes, like the ids of the changes at the anchor. */
    [attribute: `data-${string}`]: string | boolean | undefined;
}

/**
 * Something the two sides of compare mode line up at: a field, a list item, or the end of a list.
 * The empty spacer above its content gets the height that puts it level with the other side.
 */
export const Anchor = ({ anchor, fill, className, children, ...attributes }: AnchorProps) => {
    return (
        <div
            {...attributes}
            /*
             * A new block formatting context: a negative margin inside cannot collapse through an
             * empty spacer and move the anchor, so a spacer of 0px and one of 1px are 1px apart.
             */
            className={cn("flow-root", className)}
            data-compare-anchor={anchor}
            data-compare-fill={fill || undefined}
        >
            <div data-compare-spacer={true} aria-hidden={true} />
            {children}
        </div>
    );
};
