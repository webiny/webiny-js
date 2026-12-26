import React from "react";
import { Accordion } from "@webiny/admin-ui";
import type { ActivityPanelPresenter } from "../abstractions.js";
import { ActorAvatar } from "./ActorAvatar.js";
import { RowDescription } from "./RowDescription.js";
import { RowLedger } from "./RowLedger.js";
import { RowTitle } from "./RowTitle.js";

interface ActivityRowProps {
    row: ActivityPanelPresenter.Row;
}

/** One row: a record or a run of saves, collapsed to a sentence and openable to its fields. */
export const ActivityRow = ({ row }: ActivityRowProps) => {
    let ledger: React.ReactNode = <span />;

    if (row.expandable) {
        ledger = <RowLedger row={row} />;
    }

    return (
        <Accordion background={"transparent"}>
            <Accordion.Item
                // No hover wash: this is a history, not a list of actions, and a wash moving under
                // the cursor down a long timeline is motion without meaning.
                className={"before:hidden hover:before:bg-transparent"}
                interactive={row.expandable}
                icon={<ActorAvatar actor={row.actor} />}
                // Name and sentence as one child, and `subtitle` unused: the trigger lays title and
                // subtitle out in a row that doesn't wrap, which squeezed a long sentence until the
                // name broke across lines.
                title={<RowTitle row={row} />}
                description={<RowDescription row={row} />}
            >
                {ledger}
            </Accordion.Item>
        </Accordion>
    );
};
