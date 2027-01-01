import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { TenantMovePanelPresenter } from "../abstractions.js";

interface MoveOutcomeProps {
    presenter: TenantMovePanelPresenter.Interface;
}

/* Where the tenant runs right now, and what the move means for it. */
export const MoveOutcome = createReactiveComponent(function MoveOutcome({
    presenter
}: MoveOutcomeProps) {
    const move = presenter.vm.move;

    if (!move) {
        return null;
    }

    const { outcome, runsOn, period } = move;

    return (
        <div className={"flex flex-col gap-sm-extra"}>
            <Alert type={outcome.type} variant={"subtle"}>
                <div className={"flex flex-col gap-xs"}>
                    <Text as={"div"} className={"font-semibold"}>
                        {outcome.title}
                    </Text>
                    {outcome.reason ? <Text as={"div"}>{outcome.reason}</Text> : null}
                    <Text as={"div"}>{outcome.text}</Text>
                </div>
            </Alert>
            <div className={"flex justify-between gap-md"}>
                <Text as={"div"}>
                    The tenant runs on <strong>{runsOn ?? "an unknown storage"}</strong>
                </Text>
                <Text as={"div"} size={"sm"} className={"text-neutral-strong"}>
                    {period}
                </Text>
            </div>
        </div>
    );
});
