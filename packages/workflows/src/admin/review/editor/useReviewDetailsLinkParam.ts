import { useState } from "react";
import { useRoute } from "@webiny/app";

export const REVIEW_DETAILS_LINK_PARAM = "reviewId";

export interface ReviewDetailsLinkParam {
    reviewId: string | null;
    clear(): void;
}

const readReviewId = (params: Record<string, unknown> | undefined): string | null => {
    const value = params?.[REVIEW_DETAILS_LINK_PARAM];
    return typeof value === "string" && value.trim() !== "" ? value : null;
};

export const useReviewDetailsLinkParam = (): ReviewDetailsLinkParam => {
    const { route, replaceRouteParams } = useRoute();
    const [reviewId] = useState<string | null>(() => readReviewId(route?.params));
    const hasParam = readReviewId(route?.params) !== null;

    const clear = () => {
        if (!hasParam) {
            return;
        }
        replaceRouteParams((current: Record<string, unknown>) => {
            const next = { ...current };
            delete next[REVIEW_DETAILS_LINK_PARAM];
            return next;
        });
    };

    return { reviewId, clear };
};
