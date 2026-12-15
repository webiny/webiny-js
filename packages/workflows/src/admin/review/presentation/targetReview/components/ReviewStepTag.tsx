import React from "react";
import { Tag } from "@webiny/admin-ui";
import { Tooltip } from "@webiny/admin-ui";
import type { TargetReviewTag } from "../abstractions.js";
import { REVIEW_TAG_ICONS } from "./reviewBarAppearance.js";

export interface ReviewStepTagProps {
    tag: TargetReviewTag;
    tooltip: string | null;
}

export const ReviewStepTag = (props: ReviewStepTagProps) => {
    const { tag, tooltip } = props;

    let icon: React.ReactElement | undefined = undefined;
    if (tag.icon) {
        const TagIcon = REVIEW_TAG_ICONS[tag.icon];
        icon = <TagIcon />;
    }

    const element = <Tag variant={tag.variant} content={tag.label} icon={icon} />;
    if (tooltip === null) {
        return element;
    }
    return <Tooltip trigger={element} content={tooltip} />;
};
