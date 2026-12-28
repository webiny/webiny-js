import React from "react";
import { Tag } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app-admin";
import type { TenantEntry } from "~/admin/types.js";
import { StorageCopiesFeature } from "./feature.js";
import { StorageCopyActions } from "./StorageCopyActions.js";
import { StorageCopyDetail } from "./StorageCopyDetail.js";

const TAG_VARIANTS = {
    copying: "neutral-muted",
    copied: "success-light",
    failed: "destructive-light"
} as const;

interface StorageCopyStateProps {
    entry: TenantEntry;
}

/* What became of moving the tenant to another storage, and what can be done next. */
export const StorageCopyState = createReactiveComponent(function StorageCopyState({
    entry
}: StorageCopyStateProps) {
    const { listPresenter } = useFeature(StorageCopiesFeature);
    const state = listPresenter.getState(entry);

    if (!state) {
        return null;
    }

    return (
        <div className={"flex flex-col items-start gap-xs pt-xs"}>
            <Tag variant={TAG_VARIANTS[state.status]} content={state.label} />
            <StorageCopyDetail state={state} />
            <StorageCopyActions entry={entry} state={state} />
        </div>
    );
});
