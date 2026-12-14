import React from "react";
import { Icon } from "@webiny/admin-ui";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import { ReactComponent as RemoveIcon } from "@webiny/icons/remove.svg";
import { ReactComponent as SwapVertIcon } from "@webiny/icons/swap_vert.svg";

interface OperationGlyphProps {
    operation: string | null;
}

/**
 * Added, removed and moved are the structural outcomes a reader scans for, so each takes a glyph in
 * a semantic colour. An ordinary edit is the default and takes none: a mark on every chip would
 * spend attention on the case that never needs it.
 */
export const OperationGlyph = ({ operation }: OperationGlyphProps) => {
    if (operation === "added") {
        return (
            <Icon
                size={"sm"}
                color={"inherit"}
                className={"fill-success"}
                label={operation}
                icon={<AddIcon />}
            />
        );
    }

    if (operation === "removed") {
        return (
            <Icon
                size={"sm"}
                color={"inherit"}
                className={"fill-destructive"}
                label={operation}
                icon={<RemoveIcon />}
            />
        );
    }

    if (operation === "moved" || operation === "replaced") {
        return (
            <Icon
                size={"sm"}
                color={"inherit"}
                className={"fill-warning"}
                label={operation}
                icon={<SwapVertIcon />}
            />
        );
    }

    return null;
};
