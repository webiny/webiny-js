import React from "react";
import { Text } from "@webiny/admin-ui";
import type { ActivityPanelPresenter } from "../abstractions.js";
import { PendingNote } from "./PendingNote.js";
import { RowTime } from "./RowTime.js";
import { SummaryLine } from "./SummaryLine.js";
import { ViaNote } from "./ViaNote.js";

interface RowDescriptionProps {
    row: ActivityPanelPresenter.Row;
}

/**
 * Under the name: what the row said, when, and anything that qualifies who did it.
 *
 * Two shapes that have to sit together in a list without the shorter one reading as unfinished. A
 * row with a sentence carries it; a row without one names the fields it touched. Both keep the same
 * left edge and end on the time.
 */
export const RowDescription = ({ row }: RowDescriptionProps) => {
    let said: React.ReactNode = null;
    let subject: React.ReactNode = null;
    let via: React.ReactNode = null;

    if (row.summary) {
        said = <SummaryLine sentence={row.summary} />;
    } else if (row.summaryPending) {
        said = <PendingNote />;
    } else if (row.fieldsLine) {
        said = (
            <Text as={"div"} size={"sm"} className={"text-wrap-pretty text-neutral-strong"}>
                {row.fieldsLine}
            </Text>
        );
    }

    if (row.subjectLabel) {
        let note = "";

        if (row.hasNote) {
            note = " — a note was left";
        }

        subject = <Text as={"div"} size={"sm"}>{`Step: ${row.subjectLabel}${note}`}</Text>;
    }

    if (row.actor.via) {
        via = <ViaNote text={row.actor.via} />;
    }

    return (
        <>
            {said}
            <RowTime row={row} />
            {subject}
            {via}
        </>
    );
};
