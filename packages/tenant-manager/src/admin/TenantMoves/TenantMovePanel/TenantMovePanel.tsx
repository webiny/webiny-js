import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Drawer } from "@webiny/admin-ui";
import { Loader } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { TenantMovePanelPresenter } from "../abstractions.js";
import { MoveActions } from "./MoveActions.js";
import { MoveView } from "./MoveView.js";

interface TenantMovePanelProps {
    presenter: TenantMovePanelPresenter.Interface;
}

/* A tenant's latest move to another storage, also after it ended. */
export const TenantMovePanel = createReactiveComponent(function TenantMovePanel({
    presenter
}: TenantMovePanelProps) {
    const { vm } = presenter;

    return (
        <Drawer
            open={vm.open}
            onOpenChange={open => {
                if (!open) {
                    presenter.close();
                }
            }}
            modal={true}
            width={720}
            title={vm.title}
            description={vm.move?.route}
            headerSeparator={true}
            footerSeparator={true}
            actions={<MoveActions presenter={presenter} />}
        >
            <div className={"flex flex-col gap-lg pt-lg"}>
                {vm.error ? (
                    <Alert type={"warning"} variant={"subtle"}>
                        {`The move can't be read right now: ${vm.error}`}
                    </Alert>
                ) : null}
                {vm.isLoading ? <Loader text={"Loading the move..."} /> : null}
                {vm.move ? <MoveView move={vm.move} /> : null}
            </div>
        </Drawer>
    );
});
