import React from "react";
import { cn } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { ActivityPanelPresenter } from "../abstractions.js";
import { PendingNote } from "./PendingNote.js";
import { SaveLine } from "./SaveLine.js";
import { SummaryLine } from "./SummaryLine.js";

interface RunLineProps {
    run: ActivityPanelPresenter.Run;
}

/**
 * One run of the ledger: when it began, what it said about itself, and the saves it holds. One
 * column for the whole run, so the sentence, the placeholder and every save's fields share an edge.
 */
export const RunLine = ({ run }: RunLineProps) => {
    let said: React.ReactNode = null;

    if (run.sentence) {
        said = <SummaryLine sentence={run.sentence} />;
    } else if (run.pending) {
        said = <PendingNote />;
    }

    return (
        <div
            className={
                "grid grid-cols-[52px_1fr] gap-xs border-b-sm border-dashed border-neutral-dimmed py-sm last:border-b-none"
            }
        >
            <Text
                size={"sm"}
                className={"pt-xxs pr-xxs text-right tabular-nums text-neutral-muted"}
            >
                {run.clock}
            </Text>
            <div className={"min-w-0 pl-xs"}>
                {said}
                {/* The gap only separates the saves from what the run said, so only where it said something. */}
                <div className={cn("flex flex-col gap-xs", said !== null && "mt-xs")}>
                    {run.saves.map(save => (
                        <SaveLine key={save.id} save={save} showTime={run.showSaveTimes} />
                    ))}
                </div>
            </div>
        </div>
    );
};
