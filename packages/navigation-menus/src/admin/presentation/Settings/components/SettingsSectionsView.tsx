import React from "react";
import { Accordion, Alert, Heading, Separator } from "@webiny/admin-ui";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { SettingRowVm } from "../SettingRowVm.js";
import type { SettingsSectionVm } from "../SettingsSectionVm.js";
import { SettingRowGroups } from "../SettingRowGroups.js";
import { InheritedSettingField } from "./InheritedSettingField.js";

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
}

/** The sections of a settings scope: plain rows, then one accordion per wildcard field. */
export const SettingsSectionsView = (props: SettingsSectionsViewProps) => {
    const renderRow = (row: SettingRowVm) => (
        <InheritedSettingField
            key={row.key}
            row={row}
            input={props.inputFor(row.key)}
            context={props.contextFor(row.key)}
            levelLabel={props.levelLabel}
            note={props.notes?.[row.key] ?? null}
            onChange={props.onChange}
            onSet={props.onSet}
            onReset={props.onReset}
        />
    );
    return (
        <div className={"flex flex-col gap-lg"}>
            {props.sections.map(section => (
                <div key={section.title} className={"flex flex-col gap-lg"}>
                    <Separator variant={"accent"} labelPosition={"start"}>
                        {section.title}
                    </Separator>
                    {SettingRowGroups.from(section.rows, key => props.columnsFor?.(key) === "half")
                        .toList()
                        .map(group =>
                            group.half ? (
                                <div
                                    key={group.rows[0].key}
                                    className={"grid grid-cols-1 md:grid-cols-2 gap-lg"}
                                >
                                    {group.rows.map(renderRow)}
                                </div>
                            ) : (
                                group.rows.map(renderRow)
                            )
                        )}
                    {section.segmentGroups.map(group => (
                        <div key={group.prefix} className={"flex flex-col gap-sm"}>
                            <Heading level={6}>{group.label}</Heading>
                            {group.error && (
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
                            )}
                            <Accordion>
                                {group.items.map(item => (
                                    <Accordion.Item
                                        key={item.value}
                                        title={item.label}
                                        description={`${item.setCount} set`}
                                    >
                                        <div className={"flex flex-col gap-md"}>
                                            {item.rows.map(renderRow)}
                                        </div>
                                    </Accordion.Item>
                                ))}
                            </Accordion>
                        </div>
                    ))}
                </div>
            ))}
        </div>
    );
};
