import React from "react";
import { Accordion } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { SettingRowVm } from "~/admin/presentation/Settings/SettingRowVm.js";
import type { SettingSegmentItemVm } from "~/admin/presentation/Settings/SettingsSectionVm.js";
import { SegmentItemFooter } from "./SegmentItemFooter.js";

export interface SegmentItemProps {
    item: SettingSegmentItemVm;
    open: boolean;
    /** The Defaults item has no "Use defaults" action. */
    isDefaults: boolean;
    /** A line above the item's fields; null for none. */
    note: string | null;
    /** Without edit permission there is no "Use defaults" action. */
    canEdit: boolean;
    /** `preview` false: the rows' fields show no URL preview; the Defaults item has none. */
    renderRows(rows: SettingRowVm[], preview: boolean): React.ReactNode;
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
    note,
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

    let content: React.ReactNode = null;
    if (open) {
        content = (
            <div className={"flex flex-col gap-md"}>
                {note ? <Text size={"sm"}>{note}</Text> : null}
                {renderRows(rows, !isDefaults)}
                <SegmentItemFooter
                    title={summary.title}
                    canUseDefaults={canEdit && !isDefaults && item.setCount > 0}
                    onUseDefaults={onUseDefaults}
                    onCancel={onCancel}
                    onDone={onDone}
                />
            </div>
        );
    }

    return (
        <Accordion.Item
            title={summary.title}
            description={summary.description}
            actions={<Tag content={tag.text} variant={tag.variant} />}
            open={open}
            onOpenChange={onOpenChange}
        >
            {content}
        </Accordion.Item>
    );
};
