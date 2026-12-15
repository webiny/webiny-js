import React from "react";
import { Button } from "@webiny/admin-ui";
import type { TargetReviewPresenter } from "@webiny/workflows/admin/review/presentation/targetReview/abstractions.js";
import { ReviewTooltip } from "@webiny/workflows/admin/review/presentation/targetReview/components/ReviewTooltip.js";
import { ReactComponent as PublishIcon } from "@webiny/icons/publish.svg";

export interface DisabledPublishButtonProps {
    presenter: TargetReviewPresenter.Interface;
}

export const DisabledPublishButton = ({ presenter }: DisabledPublishButtonProps) => {
    return (
        <ReviewTooltip presenter={presenter}>
            {describedBy => (
                <Button
                    type={"button"}
                    variant={"primary"}
                    text={"Publish"}
                    icon={<PublishIcon />}
                    aria-disabled={"true"}
                    aria-describedby={describedBy}
                />
            )}
        </ReviewTooltip>
    );
};
