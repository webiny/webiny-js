import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { ActivityPanelPresenter } from "../abstractions.js";
import { RunLine } from "./RunLine.js";

interface RowLedgerProps {
    row: ActivityPanelPresenter.Row;
}

/**
 * What a row shows once opened: its runs, newest first, as a ledger. A clock column carries the
 * nesting, so no level needs a box or an indent of its own.
 */
export const RowLedger = ({ row }: RowLedgerProps) => {
    let truncated: React.ReactNode = null;

    if (row.truncated) {
        truncated = (
            <Alert type={"warning"} variant={"subtle"} icon={null} className={"mt-xs"}>
                <Text size={"sm"}>
                    More fields changed than are listed. The rest were rolled up to a common parent.
                </Text>
            </Alert>
        );
    }

    return (
        // The accordion's content slot pads itself and takes no class, so the negative margins
        // cancel its padding and the ledger sets its own, measured from the border.
        <div className={"-mx-xxl -mb-lg border-t-sm border-neutral-dimmed px-md py-xs"}>
            {row.runs.map(run => (
                <RunLine key={run.id} run={run} />
            ))}
            {truncated}
        </div>
    );
};
