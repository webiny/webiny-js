import React from "react";
import { ReactComponent as SendIcon } from "@webiny/icons/send.svg";
import { ReviewWidgetCard } from "./ReviewWidgetCard.js";

export const ReviewMyRequestsWidget = () => {
    return <ReviewWidgetCard kind="myRequests" title="My requests" icon={<SendIcon />} />;
};
