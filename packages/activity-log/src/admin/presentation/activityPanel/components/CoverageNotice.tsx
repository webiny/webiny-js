import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as HistoryToggleOffIcon } from "@webiny/icons/history_toggle_off.svg";

interface CoverageNoticeProps {
    /** Null when the timeline covers the entry's whole life. */
    notice: string | null;
}

/** Where the timeline starts, for an entry that existed before activity was recorded. */
export const CoverageNotice = ({ notice }: CoverageNoticeProps) => {
    if (notice === null) {
        return null;
    }

    return (
        <Alert
            type={"info"}
            variant={"subtle"}
            icon={<HistoryToggleOffIcon />}
            className={"m-sm-extra"}
        >
            <Text size={"sm"}>{notice}</Text>
        </Alert>
    );
};
