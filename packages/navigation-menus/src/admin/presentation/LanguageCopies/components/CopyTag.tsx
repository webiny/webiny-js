import React from "react";
import { Tag } from "@webiny/admin-ui";
import { Tooltip } from "@webiny/admin-ui";
import type { CopyTagVm } from "~/admin/presentation/LanguageCopies/abstractions.js";

export interface CopyTagProps {
    tag: CopyTagVm;
}

/** One tag of a copy line, with its tooltip when it has one. */
export const CopyTag = ({ tag }: CopyTagProps) => {
    const element = <Tag content={tag.text} variant={tag.variant} />;
    if (!tag.tooltip) {
        return element;
    }
    return <Tooltip content={tag.tooltip} trigger={element} />;
};
