import React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { ReviewDetailsPresenterFeature } from "../feature.js";
import type { ReviewFieldLabels } from "../abstractions.js";
import { ReviewDetailsDrawerView } from "./ReviewDetailsDrawerView.js";

export interface ReviewDetailsDrawerProps {
    reviewId: string;
    reviewsUrl: string | null;
    onClose: () => void;
    onChanged?: () => void;
    fieldLabels?: ReviewFieldLabels;
    contentTypeLabel?: string | null;
    contentUrl?: string | null;
}

export const ReviewDetailsDrawer = (props: ReviewDetailsDrawerProps) => {
    const { reviewId, reviewsUrl, onClose, onChanged, fieldLabels } = props;
    const { contentTypeLabel, contentUrl } = props;
    const { presenter } = useFeature(ReviewDetailsPresenterFeature);

    useEffect(() => {
        presenter.init({
            reviewId,
            reviewsUrl,
            onClose,
            onChanged,
            fieldLabels,
            contentTypeLabel,
            contentUrl
        });
        return () => presenter.dispose();
    }, [presenter, reviewId]);

    return (
        <ReviewDetailsDrawerView
            presenter={presenter}
            reviewsUrl={reviewsUrl}
            onClose={onClose}
            onChanged={onChanged}
        />
    );
};
