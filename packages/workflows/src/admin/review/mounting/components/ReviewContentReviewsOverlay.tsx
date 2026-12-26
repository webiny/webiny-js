import React from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { Heading } from "@webiny/admin-ui";
import { Scrollbar } from "@webiny/admin-ui";
import { OverlayLayout } from "@webiny/app-admin";
import { useRoute } from "@webiny/app-admin";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { IReviewRowProvider } from "~/admin/review/presentation/reviewList/abstractions.js";
import { ReviewListView } from "~/admin/review/presentation/reviewList/components/ReviewListView.js";

export interface ReviewContentReviewsOverlayProps {
    app: WorkflowAppKind;
    rowProvider: IReviewRowProvider;
    namespaces: string[];
    fixedContentTypeId?: string | null;
    title: string;
    onClose: () => void;
}

export const ReviewContentReviewsOverlay = (props: ReviewContentReviewsOverlayProps) => {
    const { app, rowProvider, namespaces, title, onClose } = props;
    const fixedContentTypeId = props.fixedContentTypeId ?? null;
    const { route } = useRoute();
    const routeKey = route ? `${route.pathname}${JSON.stringify(route.params ?? {})}` : "";
    const openedOn = useRef(routeKey);

    useEffect(() => {
        if (routeKey !== openedOn.current) {
            onClose();
        }
    }, [routeKey]);

    return (
        <OverlayLayout
            onExited={onClose}
            barLeft={
                <Heading level={5} className={"text-neutral-primary"}>
                    {title}
                </Heading>
            }
        >
            <Scrollbar>
                <ReviewListView
                    app={app}
                    rowProvider={rowProvider}
                    namespaces={namespaces}
                    showContentType={false}
                    contentTypeFilter={null}
                    fixedContentTypeId={fixedContentTypeId}
                    initialScope={"all"}
                    initialState={"all"}
                    title={null}
                />
            </Scrollbar>
        </OverlayLayout>
    );
};
