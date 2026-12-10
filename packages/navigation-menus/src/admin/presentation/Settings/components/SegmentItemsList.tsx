import React from "react";
import { Accordion } from "@webiny/admin-ui";
import type { SettingRowVm } from "../SettingRowVm.js";
import type { SettingSegmentItemVm, SettingsSectionVm } from "../SettingsSectionVm.js";
import type { SegmentListProps } from "./SegmentListProps.js";
import { SegmentItem } from "./SegmentItem.js";

export interface SegmentItemsListProps {
    section: SettingsSectionVm;
    segmentList: SegmentListProps;
    renderRows(rows: SettingRowVm[]): React.ReactNode;
}

/** Defaults, then the segment items of every group: one open at a time, the rest one line each. */
export const SegmentItemsList = ({ section, segmentList, renderRows }: SegmentItemsListProps) => {
    const { defaults } = section;
    const items = section.segmentGroups.flatMap(group => group.items);

    const renderItem = (item: SettingSegmentItemVm) => (
        <SegmentItem
            key={item.key}
            item={item}
            open={segmentList.openKey === item.key}
            isDefaults={item.key === defaults?.key}
            canEdit={segmentList.canEdit}
            renderRows={renderRows}
            onOpen={segmentList.onOpen}
            onDone={segmentList.onDone}
            onCancel={segmentList.onCancel}
            onUseDefaults={segmentList.onUseDefaults}
        />
    );

    return (
        <Accordion variant={"container"} border={"accent"}>
            {defaults && renderItem(defaults)}
            {items.map(renderItem)}
        </Accordion>
    );
};
