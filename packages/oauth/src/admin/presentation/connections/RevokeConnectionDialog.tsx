import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Dialog } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { IConnectionListPresenter } from "./abstractions.js";

export interface RevokeConnectionDialogProps {
    presenter: IConnectionListPresenter;
}

export const RevokeConnectionDialog = createReactiveComponent(function RevokeConnectionDialog({
    presenter
}: RevokeConnectionDialogProps) {
    const { confirmation, revoking } = presenter.vm;
    if (!confirmation) {
        return null;
    }

    return (
        <Dialog
            open={true}
            title={confirmation.title}
            onClose={() => presenter.cancelRevoke()}
            actions={
                <>
                    <Button
                        text={"Cancel"}
                        variant={"secondary"}
                        disabled={revoking}
                        onClick={() => presenter.cancelRevoke()}
                    />
                    <Button
                        text={revoking ? "Revoking..." : confirmation.confirmLabel}
                        variant={"primary"}
                        disabled={revoking}
                        onClick={() => presenter.confirmRevoke()}
                    />
                </>
            }
        >
            <Text as={"div"}>{confirmation.description}</Text>
        </Dialog>
    );
});
