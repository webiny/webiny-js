import React from "react";
import { ReactComponent as RateReviewIcon } from "@webiny/icons/rate_review.svg";
import { ReviewWidgetCard } from "./ReviewWidgetCard.js";

export const ReviewForMeWidget = () => {
    return <ReviewWidgetCard kind="forMe" title="For me to review" icon={<RateReviewIcon />} />;
};
