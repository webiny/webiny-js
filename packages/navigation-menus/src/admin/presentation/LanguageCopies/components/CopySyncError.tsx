import React from "react";
import { Alert, TimeAgo } from "@webiny/admin-ui";
import type { CopyLineVm, ILanguageCopiesPresenter } from "../abstractions.js";
import { DisabledWithReason } from "../../components/DisabledWithReason.js";

export interface CopySyncErrorProps {
    presenter: ILanguageCopiesPresenter;
    line: CopyLineVm;
}

/** The copy's last sync failure with "Try again", disabled by the same reason as "Sync now". */
export const CopySyncError = ({ presenter, line }: CopySyncErrorProps) => {
    const { syncError } = line;
    if (!syncError) {
        return null;
    }
    const retry = (
        <Alert.Action
            text={"Try again"}
            disabled={line.syncNowDisabledReason !== null || line.busy}
            onClick={() => void presenter.syncNow(line.menuId)}
        />
    );
    const action = line.syncNowDisabledReason ? (
        <DisabledWithReason reason={line.syncNowDisabledReason}>{retry}</DisabledWithReason>
    ) : (
        retry
    );

    return (
        <Alert type={"danger"} variant={"subtle"} actions={action}>
            <>
                Sync failed <TimeAgo datetime={syncError.at} />: {syncError.message}
            </>
        </Alert>
    );
};
