import React from "react";
import { Alert, Button, Input, Tag, Text } from "@webiny/admin-ui";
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
    const description = row.description ?? undefined;
    const validation = row.error ? { isValid: false, message: row.error } : undefined;
    let field: React.ReactNode = (
        <Input
            variant={"secondary"}
            label={label}
            description={description}
            value={row.inheritedText}
            validation={validation}
            readOnly
        />
    );
    if (row.set) {
        field = (
            <SettingInput
                settingKey={row.key}
                label={label}
                description={row.description}
                value={row.value}
                error={row.error}
                readOnly={row.readOnly}
                context={context}
                onChange={value => onChange(row.key, value)}
            />
        );
    }
    const onAction = () => (row.set ? onReset(row.key) : onSet(row.key));
    return (
        <div className={"flex flex-col gap-sm"}>
            {field}
            <div className={"flex items-center gap-sm"}>
                {row.actionText && (
                    <Button
                        variant={"ghost"}
                        size={"sm"}
                        text={row.actionText}
                        disabled={row.readOnly}
                        onClick={onAction}
                    />
                )}
                {row.chain.length > 1 && (
                    <SettingSourceChain chain={row.chain} levelLabel={levelLabel} />
                )}
            </div>
            {note ? (
                <Text size={"sm"} as={"div"}>
                    {note}
                </Text>
            ) : null}
            {row.warnings.map(warning => (
                <Alert key={warning} type={"warning"}>
                    {warning}
                </Alert>
            ))}
        </div>
    );
};
