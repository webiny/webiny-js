import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { ReviewDetailsPresenter } from "../abstractions.js";
import { STEP_RUN_GONE_TEXT } from "~/admin/review/presentation/reviewDetails/ReviewDetailsViewModel.js";
import { STEP_RUN_PANEL_TITLE } from "~/admin/review/presentation/reviewDetails/ReviewDetailsViewModel.js";

export interface ReviewStepRunPanelProps {
    presenter: ReviewDetailsPresenter.Interface;
}

/*
 * The background task of an attempt (R257, R264): status, times, iterations and the fixed reason,
 * or "This task is no longer available." A modal over the drawer, closed with Close or Escape;
 * everything it shows comes from the presenter's `vm.stepRun`.
 */
export const ReviewStepRunPanel = createReactiveComponent(function ReviewStepRunPanel(
    props: ReviewStepRunPanelProps
) {
    const { presenter } = props;
    const panel = presenter.vm.stepRun;

    if (!panel.open) {
        return null;
    }

    return (
        <Dialog
            open={true}
            onOpenChange={open => {
                if (!open) {
                    presenter.closeStepRun();
                }
            }}
            title={STEP_RUN_PANEL_TITLE}
            loading={panel.loading}
            actions={
                <Button
                    variant={"tertiary"}
                    text={"Close"}
                    onClick={() => presenter.closeStepRun()}
                />
            }
        >
            <div data-role={"step-run-panel"} className={"flex flex-col gap-md"}>
                {panel.error !== null && (
                    <Alert type={"danger"} variant={"subtle"}>
                        {panel.error}
                    </Alert>
                )}
                {panel.gone && <Text size={"md"}>{STEP_RUN_GONE_TEXT}</Text>}
                {panel.rows.length > 0 && (
                    <List>
                        {panel.rows.map(row => (
                            <List.Item key={row.label} title={row.label} description={row.value} />
                        ))}
                    </List>
                )}
            </div>
        </Dialog>
    );
});
