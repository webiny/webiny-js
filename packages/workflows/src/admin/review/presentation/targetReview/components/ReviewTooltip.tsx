import React from "react";
import { useId } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Tooltip } from "@webiny/admin-ui";
import type { TargetReviewPresenter } from "../abstractions.js";

export interface ReviewTooltipProps {
    presenter: TargetReviewPresenter.Interface;
    children: (describedBy: string | undefined) => React.ReactNode;
}

export const ReviewTooltip = createReactiveComponent(function ReviewTooltip(
    props: ReviewTooltipProps
) {
    const { presenter, children } = props;
    const descriptionId = useId();
    const reason = presenter.vm.publishDisabledReason;

    if (reason === null) {
        return <>{children(undefined)}</>;
    }

    return (
        <>
            <Tooltip trigger={children(descriptionId)} content={reason} />
            <span id={descriptionId} className={"sr-only"}>
                {reason}
            </span>
        </>
    );
});
