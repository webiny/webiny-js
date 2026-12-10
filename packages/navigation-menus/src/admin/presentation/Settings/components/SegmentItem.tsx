import React from "react";
import { Accordion, Tag } from "@webiny/admin-ui";
import type { SettingRowVm } from "../SettingRowVm.js";
import type { SettingSourceVm } from "../SettingSourceVm.js";
import type { SettingSegmentItemVm } from "../SettingsSectionVm.js";
import { SegmentItemFooter } from "./SegmentItemFooter.js";

// Placeholder (settings CMS URL patterns plan, Decision 9).
const FIX_ERRORS_TEXT = "Fix errors";

export interface SegmentItemProps {
    item: SettingSegmentItemVm;
    open: boolean;
    /** The Defaults item has no "Use defaults" action. */
    isDefaults: boolean;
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
    renderRows,
    onOpen,
    onDone,
    onCancel,
    onUseDefaults
}: SegmentItemProps) => {
    const { summary } = item;
    // Inside the item the rows carry the plain field label, not "<segment> · <field>".
    const rows = item.rows.map(row => ({ ...row, label: row.fieldLabel }));
    let tag: SettingSourceVm = summary.sourceTag;
    if (summary.hasError) {
        tag = { text: FIX_ERRORS_TEXT, variant: "destructive-light" };
    }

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
                        canUseDefaults={!isDefaults && item.setCount > 0}
                        onUseDefaults={onUseDefaults}
                        onCancel={onCancel}
                        onDone={onDone}
                    />
                </div>
            )}
        </Accordion.Item>
    );
};
