import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import type { DevicePresenter } from "./abstractions.js";

export interface DeviceDoneProps {
    presenter: DevicePresenter.Interface;
}

export const DeviceDone = createReactiveComponent(function DeviceDone({
    presenter
}: DeviceDoneProps) {
    const { vm } = presenter;
    const type = vm.status === "approved" ? "success" : "info";

    return (
        <div className={"flex flex-col gap-md"}>
            <Alert type={type}>{vm.doneMessage}</Alert>
            <div className={"flex justify-end"}>
                <Button
                    text={"Connect another device"}
                    variant={"secondary"}
                    onClick={() => presenter.startOver()}
                />
            </div>
        </div>
    );
});
