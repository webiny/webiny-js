import React from "react";
import { Accordion } from "@webiny/admin-ui";
import type { SettingRowVm } from "~/admin/presentation/Settings/SettingRowVm.js";
import type { SettingSegmentItemVm } from "~/admin/presentation/Settings/SettingsSectionVm.js";
import type { SettingsSectionVm } from "~/admin/presentation/Settings/SettingsSectionVm.js";
import type { SegmentListProps } from "./SegmentListProps.js";
import { SegmentItem } from "./SegmentItem.js";

export interface SegmentItemsListProps {
    section: SettingsSectionVm;
    segmentList: SegmentListProps;
    /** `preview` false: the rows' fields show no URL preview. */
    renderRows(rows: SettingRowVm[], preview: boolean): React.ReactNode;
}

/** Defaults, then the segment items of every group: one open at a time, the rest one line each. */
export const SegmentItemsList = ({ section, segmentList, renderRows }: SegmentItemsListProps) => {
    const { defaults } = section;
    const items = section.segmentGroups.flatMap(group => group.items);

    const renderItem = (item: SettingSegmentItemVm) => {
        const isDefaults = item.key === defaults?.key;
        return (
            <SegmentItem
                key={item.key}
                item={item}
                open={segmentList.openKey === item.key}
                isDefaults={isDefaults}
                note={isDefaults ? section.defaultsNote : null}
                canEdit={segmentList.canEdit}
                renderRows={renderRows}
                onOpen={segmentList.onOpen}
                onDone={segmentList.onDone}
                onCancel={segmentList.onCancel}
                onUseDefaults={segmentList.onUseDefaults}
            />
        );
    };

    return (
        <Accordion variant={"container"} border={"accent"}>
            {defaults ? renderItem(defaults) : null}
            {items.map(renderItem)}
        </Accordion>
    );
};
