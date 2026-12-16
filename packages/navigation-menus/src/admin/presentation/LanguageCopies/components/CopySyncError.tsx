import React from "react";
import { Alert } from "@webiny/admin-ui";
import { TimeAgo } from "@webiny/admin-ui";
import type { CopyLineVm } from "~/admin/presentation/LanguageCopies/abstractions.js";
import type { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/abstractions.js";
import { DisabledWithReason } from "~/admin/presentation/components/DisabledWithReason.js";

export interface CopySyncErrorProps {
    presenter: LanguageCopiesPresenter.Interface;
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
            text={line.retryText}
            disabled={line.syncNowDisabledReason !== null || line.busy}
            onClick={() => void presenter.syncNow(line.menuId)}
        />
    );
    let action = retry;
    if (line.syncNowDisabledReason) {
        action = (
            <DisabledWithReason reason={line.syncNowDisabledReason}>{retry}</DisabledWithReason>
        );
    }

    return (
        <Alert type={"danger"} variant={"subtle"} actions={action}>
            Sync failed <TimeAgo datetime={syncError.at} />: {syncError.message}
        </Alert>
    );
};
