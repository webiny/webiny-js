import React from "react";
import { Tag } from "@webiny/admin-ui";
import type { ActivityPanelPresenter } from "../abstractions.js";
import { OperationGlyph } from "./OperationGlyph.js";

interface FieldChipProps {
    field: ActivityPanelPresenter.Field;
}

/**
 * One changed field, as a chip: a heavy save reads as one wrapping line instead of a line per
 * field. A list item carries its position.
 */
export const FieldChip = ({ field }: FieldChipProps) => {
    let position: React.ReactNode = null;

    if (field.position !== null) {
        position = <span className={"text-neutral-strong"}>{`· item ${field.position}`}</span>;
    }

    return (
        <Tag
            variant={"neutral-light"}
            content={
                <span className={"flex items-center gap-xxs"}>
                    <OperationGlyph operation={field.operation} />
                    <span>{field.label}</span>
                    {position}
                </span>
            }
        />
    );
};
