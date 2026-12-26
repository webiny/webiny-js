import React from "react";
import { Tooltip } from "@webiny/admin-ui";
import type { ReviewListStateVm } from "../abstractions.js";

export interface ReviewListStateLabelProps {
    state: ReviewListStateVm;
}

export const ReviewListStateLabel = ({ state }: ReviewListStateLabelProps) => {
    if (!state.disabledReason) {
        return <>{state.label}</>;
    }

    return (
        <Tooltip
            trigger={
                <span data-role="review-list-state-disabled" className="pointer-events-auto">
                    {state.label}
                </span>
            }
            content={state.disabledReason}
        />
    );
};
