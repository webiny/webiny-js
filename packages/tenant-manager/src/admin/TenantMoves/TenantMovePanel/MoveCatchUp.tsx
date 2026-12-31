import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { TenantMovePanelPresenter } from "../abstractions.js";
import { MoveRounds } from "./MoveRounds.js";
import { MoveSection } from "./MoveSection.js";

interface MoveCatchUpProps {
    catchUp: NonNullable<TenantMovePanelPresenter.Move["catchUp"]>;
}

export const MoveCatchUp = ({ catchUp }: MoveCatchUpProps) => {
    return (
        <MoveSection title={"Catching up"}>
            <Alert type={catchUp.arrival.type} variant={"subtle"} size={"sm"}>
                {catchUp.arrival.text}
            </Alert>
            {catchUp.duration ? <Text as={"div"}>{catchUp.duration}</Text> : null}
            {catchUp.waitingTasks ? <Text as={"div"}>{catchUp.waitingTasks}</Text> : null}
            <MoveRounds rounds={catchUp.rounds} note={catchUp.roundsNote} />
        </MoveSection>
    );
};
