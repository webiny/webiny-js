import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { TenantMovePanelPresenter } from "../abstractions.js";
import { MoveRounds } from "./MoveRounds.js";
import { MoveSection } from "./MoveSection.js";

interface MoveCatchUpProps {
    presenter: TenantMovePanelPresenter.Interface;
}

export const MoveCatchUp = createReactiveComponent(function MoveCatchUp({
    presenter
}: MoveCatchUpProps) {
    const catchUp = presenter.vm.move?.catchUp;

    if (!catchUp) {
        return null;
    }

    return (
        <MoveSection title={"Catching up"}>
            <Alert type={catchUp.arrival.type} variant={"subtle"} size={"sm"}>
                {catchUp.arrival.text}
            </Alert>
            {catchUp.duration ? <Text as={"div"}>{catchUp.duration}</Text> : null}
            {catchUp.waitingTasks ? <Text as={"div"}>{catchUp.waitingTasks}</Text> : null}
            <MoveRounds presenter={presenter} />
        </MoveSection>
    );
});
