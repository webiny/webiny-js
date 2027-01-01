import React from "react";
import { useCallback } from "react";
import { Button } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import { useDialogs } from "@webiny/app-admin";
import type { TenantMovePanelPresenter } from "../abstractions.js";
import { useMoveRequest } from "../useMoveRequest.js";

interface MoveActionsProps {
    presenter: TenantMovePanelPresenter.Interface;
}

export const MoveActions = createReactiveComponent(function MoveActions({
    presenter
}: MoveActionsProps) {
    const { vm } = presenter;
    const dialogs = useDialogs();
    const sendCancel = useCallback(() => presenter.cancel(), [presenter]);
    const sendTryAgain = useCallback(() => presenter.tryAgain(), [presenter]);
    const cancel = useMoveRequest(sendCancel, "Could not cancel the move");
    const tryAgain = useMoveRequest(sendTryAgain, "Could not try the move again");

    const confirmCancel = () => {
        dialogs.showDialog({
            title: "Cancel this move?",
            content: <Text as={"div"}>{vm.cancelConsequence}</Text>,
            acceptLabel: "Yes, cancel the move",
            cancelLabel: "Keep moving",
            loadingLabel: "Canceling the move...",
            onAccept: cancel
        });
    };

    return (
        <>
            <Button variant={"secondary"} text={"Close"} onClick={() => presenter.close()} />
            {vm.canCancel ? (
                <Button
                    variant={"destructive"}
                    text={"Cancel move"}
                    disabled={vm.isCanceling}
                    onClick={confirmCancel}
                />
            ) : null}
            {vm.canTryAgain ? (
                <Button
                    variant={"primary"}
                    text={"Try again"}
                    disabled={vm.isTryingAgain}
                    onClick={tryAgain}
                />
            ) : null}
        </>
    );
});
