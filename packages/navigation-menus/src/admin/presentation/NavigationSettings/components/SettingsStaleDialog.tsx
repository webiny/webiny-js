import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import type { NavigationSettingsPresenter } from "~/admin/presentation/NavigationSettings/abstractions.js";

const TITLE = "These settings changed";
const DESCRIPTION =
    "Someone saved the navigation settings after you opened them. Reload to see them. Your edits here will be lost.";
const RELOAD_TEXT = "Reload";
const CANCEL_TEXT = "Cancel";

export interface SettingsStaleDialogProps {
    presenter: NavigationSettingsPresenter.Interface;
}

/** A save refused as stale: Reload loads the settings again, Cancel keeps the edits. */
export const SettingsStaleDialog = createReactiveComponent(
    ({ presenter }: SettingsStaleDialogProps) => (
        <Dialog
            open={presenter.vm.dialog === "stale"}
            onOpenChange={open => {
                if (!open) {
                    presenter.closeDialog();
                }
            }}
            title={TITLE}
            description={DESCRIPTION}
            actions={
                <>
                    <Button
                        variant={"secondary"}
                        text={CANCEL_TEXT}
                        onClick={() => presenter.closeDialog()}
                    />
                    <Button
                        variant={"primary"}
                        text={RELOAD_TEXT}
                        onClick={() => void presenter.reloadAfterStale()}
                    />
                </>
            }
        >
            {null}
        </Dialog>
    )
);
