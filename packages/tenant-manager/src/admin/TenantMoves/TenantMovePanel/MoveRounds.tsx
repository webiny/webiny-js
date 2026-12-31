import React from "react";
import { Text } from "@webiny/admin-ui";
import type { TenantMovePanelPresenter } from "../abstractions.js";

type CatchUp = NonNullable<TenantMovePanelPresenter.Move["catchUp"]>;

interface MoveRoundsProps {
    rounds: CatchUp["rounds"];
    note: CatchUp["roundsNote"];
}

/* What each round carried over from the old storage. */
export const MoveRounds = ({ rounds, note }: MoveRoundsProps) => {
    if (!rounds.length) {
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
                {rounds.map(({ number, time, changes }) => (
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
            {note ? (
                <Text as={"div"} size={"sm"} className={"text-neutral-strong"}>
                    {note}
                </Text>
            ) : null}
        </div>
    );
};
