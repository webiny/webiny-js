import React from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { useState } from "react";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { SettingRowVm } from "../SettingRowVm.js";
import { SettingSourceChain } from "./SettingSourceChain.js";
import type { OpenSettingsLevel } from "../OpenSettingsLevel.js";

const INPUT_SELECTOR = "input,textarea,[role=combobox]";

export interface InheritedSettingFieldProps {
    row: SettingRowVm;
    input: React.ComponentType<SettingInputProps>;
    context: Record<string, unknown> | null;
    levelLabel(level: SettingsLevelValues): string;
    /** A line under the row, before its warnings; null for none. */
    note?: string | null;
    /** Moves the focus into the field's input; `onFocused` reports that it did. */
    focus?: boolean;
    onFocused?(): void;
    /** Opens the settings of the chain's winning site-wide or language level; no link without. */
    onOpenLevel?: OpenSettingsLevel;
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
    focus = false,
    onFocused,
    onOpenLevel = null,
    onChange,
    onSet,
    onReset
}: InheritedSettingFieldProps) => {
    const wrapper = useRef<HTMLDivElement>(null);
    // Purely visual: the warnings show while the focus is inside the field.
    const [focused, setFocused] = useState(false);
    useEffect(() => {
        if (!focus) {
            return;
        }
        wrapper.current?.querySelector<HTMLElement>(INPUT_SELECTOR)?.focus();
        onFocused?.();
    }, [focus, onFocused]);
    const label = (
        <span className={"flex items-center gap-sm"}>
            {row.label}
            {row.source ? <Tag content={row.source.text} variant={row.source.variant} /> : null}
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
                    variant={"ghost"}
                    size={"sm"}
                    text={row.actionText}
                    disabled={row.readOnly}
                    onClick={onAction}
                />
            ) : null}
            {showChain ? (
                <SettingSourceChain
                    chain={row.chain}
                    levelLabel={levelLabel}
                    valueLabels={row.valueLabels}
                    onOpenLevel={onOpenLevel}
                />
            ) : null}
        </span>
    ) : null;
    // An inherited row shows the field's own input, read only, so a select shows its option label.
    const field = (
        <SettingInput
            settingKey={row.settingKey}
            label={label}
            description={row.inheritedDescription ?? row.description}
            value={row.set ? row.value : row.inheritedValue}
            error={row.error}
            readOnly={row.readOnly || !row.set}
            inherited={!row.set}
            note={fieldNote}
            context={context}
            baseUrl={row.baseUrl}
            trailingSlash={row.trailingSlash}
            onChange={value => onChange(row.key, value)}
        />
    );
    // Focus moving inside the field, as to its action, keeps the warnings.
    const onBlur = (event: React.FocusEvent<HTMLDivElement>): void => {
        const next = event.relatedTarget;
        if (next instanceof Node && event.currentTarget.contains(next)) {
            return;
        }
        setFocused(false);
    };
    let warnings: React.ReactNode = null;
    if (focused) {
        warnings = row.warnings.map(warning => (
            <Alert key={warning} type={"warning"} variant={"subtle"} size={"sm"}>
                {warning}
            </Alert>
        ));
    }
    return (
        <div
            ref={wrapper}
            className={"flex flex-col gap-sm"}
            onFocus={() => setFocused(true)}
            onBlur={onBlur}
        >
            {field}
            {note ? (
                <Text size={"sm"} as={"div"}>
                    {note}
                </Text>
            ) : null}
            {warnings}
        </div>
    );
};
