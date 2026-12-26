import React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import type { ReviewTarget } from "~/admin/review/domain/types.js";
import { RequestReviewPresenterFeature } from "../feature.js";
import { RequestReviewDialogView } from "./RequestReviewDialogView.js";

export interface RequestReviewDialogProps {
    target: ReviewTarget;
    reviewsUrl: string | null;
    onConflict?: () => void;
    onDone: () => void;
    onClose: () => void;
}

export const RequestReviewDialog = (props: RequestReviewDialogProps) => {
    const { target, reviewsUrl, onConflict, onDone, onClose } = props;
    const { presenter } = useFeature(RequestReviewPresenterFeature);

    useEffect(() => {
        presenter.init({
            target,
            reviewsUrl,
            onConflict,
            onDone,
            onClose
        });
        return () => presenter.dispose();
    }, [presenter, target.namespace, target.targetRevisionId]);

    return <RequestReviewDialogView presenter={presenter} />;
};
