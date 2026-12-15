import React from "react";
import type { ReviewActionRequest } from "../ReviewActionRequest.js";
import { ReassignDialogHost } from "./ReassignDialogHost.js";
import { ReviewActionDialogHost } from "./ReviewActionDialogHost.js";

export interface ReviewActionDialogsProps {
    request: ReviewActionRequest | null;
    reviewsUrl: string | null;
    listRefreshed?: boolean;
    onConflict?: () => void;
    onDone: () => void;
    onClose: () => void;
}

export const ReviewActionDialogs = (props: ReviewActionDialogsProps) => {
    const { request } = props;
    if (request === null) {
        return null;
    }

    const key = `${request.kind}:${request.reviewId}:${request.stepId}`;
    if (request.kind === "reassign") {
        return <ReassignDialogHost key={key} {...props} request={request} />;
    }
    return <ReviewActionDialogHost key={key} {...props} request={request} />;
};
