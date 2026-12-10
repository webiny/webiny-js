import React from "react";
import { Alert, Button, Tag, Text } from "@webiny/admin-ui";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { SettingRowVm } from "../SettingRowVm.js";
import { SettingSourceChain } from "./SettingSourceChain.js";

export interface InheritedSettingFieldProps {
    row: SettingRowVm;
    input: React.ComponentType<SettingInputProps>;
    context: Record<string, unknown> | null;
    levelLabel(level: SettingsLevelValues): string;
    /** A line under the row, before its warnings; null for none. */
    note?: string | null;
    onChange(key: string, value: unknown): void;
    onSet(key: string): void;
    onReset(key: string): void;
}

/** One setting row: the value or the inherited text, its source and the action. */
export const InheritedSettingField = ({
    row,
    input: SettingInput,
    context,
    levelLabel,
    note = null,
    onChange,
    onSet,
    onReset
}: InheritedSettingFieldProps) => {
    const label = (
        <span className={"flex items-center gap-sm"}>
            {row.label}
            {row.source && <Tag content={row.source.text} variant={row.source.variant} />}
        </span>
    );
    const onAction = () => (row.set ? onReset(row.key) : onSet(row.key));
    const showChain = row.chain.length > 2;
    const hasNote = row.fallbackText !== null || row.actionText !== null || showChain;
    const fieldNote = hasNote ? (
        <span className={"flex flex-wrap items-center gap-xs"}>
            {row.fallbackText ? <span>{`${row.fallbackText} \u00b7`}</span> : null}
            {row.actionText ? (
                <Button
                    variant={"link"}
                    size={"sm"}
                    text={row.actionText}
                    disabled={row.readOnly}
                    onClick={onAction}
                />
            ) : null}
            {showChain ? <SettingSourceChain chain={row.chain} levelLabel={levelLabel} /> : null}
        </span>
    ) : null;
    // An inherited row shows the field's own input, read only, so a select shows its option label.
    const field = (
        <SettingInput
            settingKey={row.key}
            label={label}
            description={row.description}
            value={row.set ? row.value : row.inheritedValue}
            error={row.error}
            readOnly={row.readOnly || !row.set}
            inherited={!row.set}
            note={fieldNote}
            context={context}
            onChange={value => onChange(row.key, value)}
        />
    );
    return (
        <div className={"flex flex-col gap-sm"}>
            {field}
            {note ? (
                <Text size={"sm"} as={"div"}>
                    {note}
                </Text>
            ) : null}
            {row.warnings.map(warning => (
                <Alert key={warning} type={"warning"} variant={"subtle"} size={"sm"}>
                    {warning}
                </Alert>
            ))}
        </div>
    );
};
