import React from "react";
import { Alert } from "@webiny/admin-ui";
import type { SettingRowVm } from "~/admin/presentation/Settings/SettingRowVm.js";
import type { SettingsSectionVm } from "~/admin/presentation/Settings/SettingsSectionVm.js";

export interface SegmentGroupViewProps {
    group: SettingsSectionVm["segmentGroups"][number];
    asList: boolean;
    renderRows(rows: SettingRowVm[]): React.ReactNode;
    onRetry(prefix: string): void;
}

/** One segment group: its load error with a retry, and its items as flat rows unless listed. */
export const SegmentGroupView = ({ group, asList, renderRows, onRetry }: SegmentGroupViewProps) => {
    let error: React.ReactNode = null;
    if (group.error) {
        error = (
            <Alert
                type={"danger"}
                actions={<Alert.Action text={"Try again"} onClick={() => onRetry(group.prefix)} />}
            >
                {group.error}
            </Alert>
        );
    }
    let items: React.ReactNode = null;
    if (!asList) {
        items = group.items.map(item => (
            <React.Fragment key={item.value}>{renderRows(item.rows)}</React.Fragment>
        ));
    }

    return (
        <>
            {error}
            {items}
        </>
    );
};
