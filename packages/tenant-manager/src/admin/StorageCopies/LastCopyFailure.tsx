import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { ChangeStoragePresenter } from "./abstractions.js";

interface LastCopyFailureProps {
    presenter: ChangeStoragePresenter.Interface;
}

export const LastCopyFailure = createReactiveComponent(function LastCopyFailure({
    presenter
}: LastCopyFailureProps) {
    const { lastFailure } = presenter.vm;

    if (!lastFailure) {
        return null;
    }

    return (
        <Alert type={"danger"} variant={"subtle"}>
            <div>
                <Text as={"div"} className={"font-semibold"}>
                    The last copy failed
                </Text>
                <Text as={"div"}>{lastFailure}</Text>
            </div>
        </Alert>
    );
});
