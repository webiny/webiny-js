import type React from "react";

export interface ReviewContentRef {
    namespace: string;
    targetId: string;
    targetRevisionId: string;
    contentTypeId: string | null;
}

export interface IReviewContentAdapter {
    canHandle(namespace: string): boolean;
    getContentUrl(ref: ReviewContentRef): string;
    getContentTypeLabel(contentTypeId: string): string | null;
    renderContentTypeIcon(contentTypeId: string): React.ReactNode;
}
