import React from "react";
import { Accordion, Tag } from "@webiny/admin-ui";
import type { SettingRowVm } from "../SettingRowVm.js";
import type { SettingSegmentItemVm } from "../SettingsSectionVm.js";
import { SegmentItemFooter } from "./SegmentItemFooter.js";

export interface SegmentItemProps {
    item: SettingSegmentItemVm;
    open: boolean;
    /** The Defaults item has no "Use defaults" action. */
    isDefaults: boolean;
    /** Without edit permission there is no "Use defaults" action. */
    canEdit: boolean;
    renderRows(rows: SettingRowVm[]): React.ReactNode;
    onOpen(key: string): void;
    onDone(): void;
    onCancel(): void;
    onUseDefaults(): void;
}

/** One segment item as an accordion item: a summary while closed, its fields while open. */
export const SegmentItem = ({
    item,
    open,
    isDefaults,
    canEdit,
    renderRows,
    onOpen,
    onDone,
    onCancel,
    onUseDefaults
}: SegmentItemProps) => {
    const { summary } = item;
    // Inside the item the rows carry the plain field label, not "<segment> · <field>".
    const rows = item.rows.map(row => ({ ...row, label: row.fieldLabel }));
    const tag = summary.sourceTag;

    const onOpenChange = (next: boolean) => {
        if (next) {
            onOpen(item.key);
        } else {
            onDone();
        }
    };

    return (
        <Accordion.Item
            title={summary.title}
            description={summary.description}
            actions={<Tag content={tag.text} variant={tag.variant} />}
            open={open}
            onOpenChange={onOpenChange}
        >
            {open && (
                <div className={"flex flex-col gap-md"}>
                    {renderRows(rows)}
                    <SegmentItemFooter
                        title={summary.title}
                        canUseDefaults={canEdit && !isDefaults && item.setCount > 0}
                        onUseDefaults={onUseDefaults}
                        onCancel={onCancel}
                        onDone={onDone}
                    />
                </div>
            )}
        </Accordion.Item>
    );
};
