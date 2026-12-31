import React from "react";
import { Tag } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app-admin";
import type { TenantEntry } from "~/admin/types.js";
import { TenantMovesFeature } from "./feature.js";
import { ShowMoveButton } from "./ShowMoveButton.js";
import { TenantMoveDetail } from "./TenantMoveDetail.js";
import { TryMoveAgain } from "./TryMoveAgain.js";

const TAG_VARIANTS = {
    moving: "neutral-muted",
    catchingUp: "neutral-muted",
    failed: "destructive-light"
} as const;

interface TenantMoveStateProps {
    entry: TenantEntry;
}

/* How far moving the tenant to another storage is, and what can be done about a failure. */
export const TenantMoveState = createReactiveComponent(function TenantMoveState({
    entry
}: TenantMoveStateProps) {
    const { listPresenter } = useFeature(TenantMovesFeature);
    const state = listPresenter.getState(entry);

    if (!state) {
        return null;
    }

    return (
        <div className={"flex flex-col items-start gap-xs pt-xs"}>
            <Tag variant={TAG_VARIANTS[state.status]} content={state.label} />
            <TenantMoveDetail state={state} />
            <div className={"flex gap-xs"}>
                <ShowMoveButton entry={entry} />
                <TryMoveAgain entry={entry} state={state} />
            </div>
        </div>
    );
});
