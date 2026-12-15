import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { DisabledWithReason } from "~/admin/presentation/components/DisabledWithReason.js";

export interface PublishButtonProps {
    presenter: MenuEditorPresenter.Interface;
}

export const PublishButton = createReactiveComponent(({ presenter }: PublishButtonProps) => {
    const reason = presenter.vm.publishDisabledReason;
    const button = (
        <Button
            variant={"primary"}
            size={"sm"}
            text={"Publish"}
            disabled={reason !== null}
            onClick={() => void presenter.publish()}
        />
    );
    if (reason === null) {
        return button;
    }
    return <DisabledWithReason reason={reason}>{button}</DisabledWithReason>;
});
