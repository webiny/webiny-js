import React from "react";
import { Text } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { TenantMovePanelPresenter } from "../abstractions.js";

interface MoveRoundsProps {
    presenter: TenantMovePanelPresenter.Interface;
}

/* What each round carried over from the old storage. */
export const MoveRounds = createReactiveComponent(function MoveRounds({
    presenter
}: MoveRoundsProps) {
    const catchUp = presenter.vm.move?.catchUp;

    if (!catchUp?.rounds.length) {
        return null;
    }

    return (
        <div className={"flex flex-col gap-xs"}>
            <ul
                className={
                    "flex flex-col gap-xs list-none m-0 p-sm max-h-[240px] overflow-auto border-sm border-neutral-muted rounded-sm"
                }
                aria-label={"Rounds"}
            >
                {catchUp.rounds.map(({ number, time, changes }) => (
                    <li key={number} className={"flex gap-md"}>
                        <Text
                            as={"div"}
                            size={"sm"}
                            className={"text-neutral-strong shrink-0 w-[150px]"}
                        >
                            {`Round ${number}, ${time}`}
                        </Text>
                        <Text as={"div"} size={"sm"} className={"first-letter:uppercase"}>
                            {changes}
                        </Text>
                    </li>
                ))}
            </ul>
            {catchUp.roundsNote ? (
                <Text as={"div"} size={"sm"} className={"text-neutral-strong"}>
                    {catchUp.roundsNote}
                </Text>
            ) : null}
        </div>
    );
});
