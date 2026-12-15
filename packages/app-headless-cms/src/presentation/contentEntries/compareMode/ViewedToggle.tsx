import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { Checkbox } from "@webiny/admin-ui";
import type { IEntryChange } from "~/domain/contentEntry/diff/index.js";
import { CompareModeFeature } from "./feature.js";

interface ViewedToggleProps {
    change: IEntryChange;
    /** Without the "Viewed" label, for a tight spot like a list item's title. */
    compact?: boolean;
}

/** "Viewed" beside a change: ticking it marks the change as read. */
export const ViewedToggle = createReactiveComponent(({ change, compact }: ViewedToggleProps) => {
    const { presenter } = useFeature(CompareModeFeature);
    return (
        <div
            className={"shrink-0"}
            title={compact ? "Viewed" : undefined}
            data-testid={"cms.compare.viewed"}
        >
            <Checkbox
                label={compact ? undefined : "Viewed"}
                aria-label={"Viewed"}
                checked={presenter.isViewed(change)}
                onChange={checked => presenter.setViewed([change.id], checked)}
            />
        </div>
    );
});
