import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import { DisabledWithReason } from "../../components/DisabledWithReason.js";
import { CopyEditorPresenter } from "../CopyEditor/abstractions.js";

export interface CopySyncControlsProps {
    presenter: CopyEditorPresenter.Interface;
}

/**
 * The copy's sync mode and "Sync now" in the editor's toolbar. The rules are the
 * language copies drawer's; the read-only reason wins. While saving there is no reason, so
 * `editable` disables the controls on its own.
 */
export const CopySyncControls = createReactiveComponent(({ presenter }: CopySyncControlsProps) => {
    const { vm } = presenter;
    const { syncMode } = vm;
    if (!vm.active || !syncMode) {
        return null;
    }

    const syncNowText = syncMode.syncing ? "Syncing…" : "Sync now";
    const syncNow = (
        <Button
            variant={"ghost"}
            size={"sm"}
            text={syncNowText}
            disabled={!vm.editable || syncMode.syncNowDisabledReason !== null || syncMode.busy}
            onClick={() => void presenter.syncNow()}
        />
    );

    return (
        <>
            <Select
                variant={"ghost"}
                size={"md"}
                width={"auto"}
                displayResetAction={false}
                value={syncMode.value}
                options={syncMode.options}
                onChange={value => void presenter.setSyncMode(value as SyncMode)}
                note={syncMode.note ?? undefined}
                disabled={syncMode.disabled || syncMode.busy || !vm.editable}
            />
            {syncMode.syncNowDisabledReason ? (
                <DisabledWithReason reason={syncMode.syncNowDisabledReason}>
                    {syncNow}
                </DisabledWithReason>
            ) : (
                syncNow
            )}
        </>
    );
});
