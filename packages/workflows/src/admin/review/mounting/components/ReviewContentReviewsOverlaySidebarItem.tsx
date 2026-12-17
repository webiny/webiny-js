import React from "react";
import { useState } from "react";
import { Sidebar } from "@webiny/admin-ui";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { IReviewRowProvider } from "~/admin/review/presentation/reviewList/abstractions.js";
import { ReviewContentReviewsOverlay } from "./ReviewContentReviewsOverlay.js";

export interface ReviewContentReviewsOverlaySidebarItemProps {
    app: WorkflowAppKind;
    rowProvider: IReviewRowProvider;
    namespaces: string[];
    fixedContentTypeId?: string | null;
    title: string;
    icon: React.ReactElement;
}

export const ReviewContentReviewsOverlaySidebarItem = (
    props: ReviewContentReviewsOverlaySidebarItemProps
) => {
    const { app, rowProvider, namespaces, fixedContentTypeId, title, icon } = props;
    const [open, setOpen] = useState(false);

    let overlay: React.ReactNode = null;
    if (open) {
        overlay = (
            <ReviewContentReviewsOverlay
                app={app}
                rowProvider={rowProvider}
                namespaces={namespaces}
                fixedContentTypeId={fixedContentTypeId}
                title={title}
                onClose={() => setOpen(false)}
            />
        );
    }

    return (
        <div className={"list-none"}>
            <Sidebar.Item
                onClick={() => setOpen(true)}
                text={"Content Reviews"}
                icon={<Sidebar.Item.Icon element={icon} label={"Content Reviews"} />}
                badge={<Sidebar.Item.Badge text={"BETA"} />}
            />
            {overlay}
        </div>
    );
};
