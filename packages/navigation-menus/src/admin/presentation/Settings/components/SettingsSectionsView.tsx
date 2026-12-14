import React from "react";
import { Alert, Separator, Text } from "@webiny/admin-ui";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { SettingRowVm } from "../SettingRowVm.js";
import type { SettingsSectionVm } from "../SettingsSectionVm.js";
import type { SettingRowGroup } from "../SettingRowGroups.js";
import { SettingRowGroups } from "../SettingRowGroups.js";
import { InheritedSettingField } from "./InheritedSettingField.js";
import type { SegmentListProps } from "./SegmentListProps.js";
import { SegmentItemsList } from "./SegmentItemsList.js";
import { SegmentToolbar } from "./SegmentToolbar.js";
import type { OpenSettingsLevel } from "../OpenSettingsLevel.js";

const SEGMENT_HINT = "Items use the defaults unless they have their own pattern";
// The toolbar shows above this many items.
const TOOLBAR_THRESHOLD = 5;

export type { SegmentListProps };

export interface SettingsSectionsViewProps {
    sections: SettingsSectionVm[];
    inputFor(key: string): React.ComponentType<SettingInputProps>;
    contextFor(key: string): Record<string, unknown> | null;
    levelLabel(level: SettingsLevelValues): string;
    onChange(key: string, value: unknown): void;
    onSet(key: string): void;
    onReset(key: string): void;
    onRetrySegments(prefix: string): void;
    /** A line under the row by row key (the drawer's downstream overrides); none without it. */
    notes?: Record<string, string>;
    /** `half` for a row that shares a line with the next `half` rows; full width without it. */
    columnsFor?(key: string): "half" | null;
    /** The key of the row whose input takes the focus; `onFocused` reports that it did. */
    focusKey?: string | null;
    onFocused?(): void;
    /** Opens the settings of a scope id from a row's "Why this value?"; no link without it. */
    onOpenLevel?: OpenSettingsLevel;
    /** Renders the segment items as a list with one open item; flat rows without it. */
    segmentList?: SegmentListProps;
}

/** The sections of a settings scope: plain rows, then each wildcard field's rows as plain fields. */
export const SettingsSectionsView = (props: SettingsSectionsViewProps) => {
    // `preview` false: the field gets no context, so a URL template shows no preview.
    const renderRow = (row: SettingRowVm, preview: boolean) => (
        <InheritedSettingField
            key={row.key}
            row={row}
            input={props.inputFor(row.key)}
            context={preview ? props.contextFor(row.key) : null}
            levelLabel={props.levelLabel}
            note={props.notes?.[row.key] ?? null}
            focus={props.focusKey === row.key}
            onFocused={props.onFocused}
            onOpenLevel={props.onOpenLevel ?? null}
            onChange={props.onChange}
            onSet={props.onSet}
            onReset={props.onReset}
        />
    );
    const renderGroup = (group: SettingRowGroup, preview: boolean) => {
        const fields = group.rows.map(row => renderRow(row, preview));
        if (group.half) {
            return (
                <div key={group.rows[0].key} className={"grid grid-cols-1 md:grid-cols-2 gap-lg"}>
                    {fields}
                </div>
            );
        }
        return fields;
    };
    const renderRows = (rows: SettingRowVm[], preview = true) =>
        SettingRowGroups.from(rows, key => props.columnsFor?.(key) === "half")
            .toList()
            .map(group => renderGroup(group, preview));
    const renderSection = (section: SettingsSectionVm) => {
        const { segmentList } = props;
        const asList = segmentList !== undefined && section.defaults !== null;
        let hint: React.ReactNode = null;
        if (asList) {
            hint = (
                <Text size={"sm"} className={"text-neutral-strong"}>
                    {SEGMENT_HINT}
                </Text>
            );
        }
        let plainRows: React.ReactNode = null;
        if (!asList) {
            plainRows = renderRows(section.rows);
        }
        let toolbar: React.ReactNode = null;
        if (asList && section.segmentTotal > TOOLBAR_THRESHOLD) {
            toolbar = (
                <SegmentToolbar
                    total={section.segmentTotal}
                    filter={segmentList.filter}
                    search={segmentList.search}
                    onFilter={segmentList.onFilter}
                    onSearch={segmentList.onSearch}
                />
            );
        }
        let itemsList: React.ReactNode = null;
        if (asList) {
            itemsList = (
                <SegmentItemsList
                    section={section}
                    segmentList={segmentList}
                    renderRows={renderRows}
                />
            );
        }
        const renderSegmentGroup = (group: SettingsSectionVm["segmentGroups"][number]) => {
            let error: React.ReactNode = null;
            if (group.error) {
                error = (
                    <Alert
                        type={"danger"}
                        actions={
                            <Alert.Action
                                text={"Try again"}
                                onClick={() => props.onRetrySegments(group.prefix)}
                            />
                        }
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
                <React.Fragment key={group.prefix}>
                    {error}
                    {items}
                </React.Fragment>
            );
        };
        return (
            <div key={section.title} className={"flex flex-col gap-sm"}>
                <div className={"flex flex-col gap-xs"}>
                    <Separator labelPosition={"start"}>{section.title}</Separator>
                    {hint}
                </div>
                <div className={"flex flex-col gap-lg"}>
                    {plainRows}
                    {section.segmentGroups.map(renderSegmentGroup)}
                    {toolbar}
                    {itemsList}
                </div>
            </div>
        );
    };

    return <div className={"flex flex-col gap-lg"}>{props.sections.map(renderSection)}</div>;
};
