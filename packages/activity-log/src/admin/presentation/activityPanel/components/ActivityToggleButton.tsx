import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { ReactComponent as HistoryIcon } from "@webiny/icons/history.svg";
import { ActivityPanelFeature } from "../feature.js";

/**
 * The header control that opens and closes the activity panel.
 *
 * Beside comments and styled like it: the two answer neighbouring questions about one entry, what
 * was said about it and what happened to it. Ghost while the panel is shut and `secondary` while it
 * is open, as the comments toggle does.
 *
 * Absent on an unsaved entry, which has no history yet.
 */
export const ActivityToggleButton = createReactiveComponent(() => {
    const { presenter } = useFeature(ActivityPanelFeature);
    const { vm } = presenter;

    if (!vm.available) {
        return null;
    }

    let variant: "secondary" | "ghost" = "ghost";

    if (vm.open) {
        variant = "secondary";
    }

    return (
        <Button
            variant={variant}
            icon={<HistoryIcon />}
            onClick={() => presenter.toggle()}
            text={"Activity"}
            data-testid={"cms.content-form.header.activity"}
        />
    );
});
