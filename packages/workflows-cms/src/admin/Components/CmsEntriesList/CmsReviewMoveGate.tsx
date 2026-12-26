import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useEntry } from "@webiny/app-headless-cms/admin/hooks/useEntry.js";
import type { ICmsEntryMetaWithReview } from "~/admin/types.js";
import { ReviewState } from "@webiny/workflows/shared/review/ReviewState.js";
import { MoveBlocked } from "~/admin/Components/CmsEntriesList/CmsReviewMoveBlocked.js";

interface MoveGateProps {
    children?: React.ReactNode;
}

export const MoveGate = createReactiveComponent((props: MoveGateProps) => {
    const { entry } = useEntry();
    const meta: ICmsEntryMetaWithReview = entry.meta;

    if (meta.system?.workflow?.reviewState === ReviewState.InProgress) {
        return <MoveBlocked />;
    }

    return <>{props.children}</>;
});
