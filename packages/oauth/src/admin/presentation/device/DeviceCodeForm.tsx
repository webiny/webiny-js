import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { DevicePresenter } from "./abstractions.js";

export interface DeviceCodeFormProps {
    presenter: DevicePresenter.Interface;
}

export const DeviceCodeForm = createReactiveComponent(function DeviceCodeForm({
    presenter
}: DeviceCodeFormProps) {
    const { vm } = presenter;

    return (
        <form
            className={"flex flex-col gap-md"}
            onSubmit={event => {
                event.preventDefault();
                presenter.submitCode();
            }}
        >
            <Text as={"div"} size={"sm"} className={"text-neutral-strong"}>
                Enter the code the app on your other device shows, for example in the terminal where
                you started the login.
            </Text>
            <Input
                label={"Code"}
                placeholder={"BDFG-HJKL"}
                value={vm.userCode}
                onChange={value => presenter.setUserCode(value)}
            />
            {vm.error ? <Alert type={"danger"}>{vm.error}</Alert> : null}
            <div className={"flex justify-end"}>
                <Button
                    text={"Continue"}
                    variant={"primary"}
                    type={"submit"}
                    disabled={!vm.canSubmitCode}
                />
            </div>
        </form>
    );
});
