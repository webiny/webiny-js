import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { ReactComponent as CompareIcon } from "@webiny/icons/difference.svg";
import { CompareModeFeature } from "./feature.js";

/** Turns compare mode on and off. Hidden for a new entry, which has nothing to compare with. */
export const ShowChangesButton = createReactiveComponent(() => {
    const { presenter } = useFeature(CompareModeFeature);
    const { vm } = presenter;

    if (!vm.available) {
        return null;
    }

    let text = "Show changes";
    if (vm.enabled && vm.diff) {
        text = `Show changes · ${vm.diff.changes.length}`;
    }

    return (
        <Button
            variant={vm.enabled ? "secondary" : "ghost"}
            icon={<CompareIcon />}
            onClick={() => presenter.toggle()}
            aria-pressed={vm.enabled}
            data-testid={"cms.content-form.header.show-changes"}
            text={text}
        />
    );
});
