import React, { useEffect, useLayoutEffect } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app";
import { Alert, Button, Code, DropdownMenu, Input, Loader, Text } from "@webiny/admin-ui";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import { UrlTemplateInputPresenterFeature } from "~/admin/presentation/UrlTemplateInput/feature.js";

// Decision 7 (placeholders).
const INSERT_TEXT = "Insert placeholder";
const PREVIEW_TEXT = "Preview URL";

/**
 * The URL template input. Resolve it only inside the settings screen's or the menu editor's scoped
 * container: the placeholders repository, and so the per-visit cache, is registered there.
 */
export const UrlTemplateSettingInput = createReactiveComponent(function UrlTemplateSettingInput({
    settingKey,
    label,
    description,
    value,
    error,
    readOnly,
    inherited,
    note,
    context,
    onChange
}: SettingInputProps) {
    const { presenter } = useFeature(UrlTemplateInputPresenterFeature);
    const text = typeof value === "string" ? value : "";

    useLayoutEffect(() => {
        presenter.init({
            settingKey,
            value: text,
            context,
            readOnly: readOnly || inherited,
            onChange: next => onChange(next)
        });
    }, [presenter, settingKey, text, JSON.stringify(context), readOnly, inherited, onChange]);

    useEffect(() => {
        return () => presenter.dispose();
    }, [presenter]);

    const { vm } = presenter;
    // An inherited row shows no preview: a result from before a reset would describe another value.
    const showPreview = !inherited;

    return (
        <div className={"flex flex-col gap-sm"}>
            <Input
                label={label}
                description={description ?? undefined}
                value={vm.value}
                onChange={next => presenter.setValue(next)}
                validation={error ? { isValid: false, message: error } : undefined}
                disabled={readOnly && !inherited}
                readOnly={inherited}
                variant={inherited ? "secondary" : "primary"}
                note={note}
            />
            {inherited ? null : (
                <div className={"flex gap-sm"}>
                    <DropdownMenu
                        onOpenChange={open => {
                            if (open) {
                                presenter.openPlaceholders();
                            }
                        }}
                        trigger={
                            <Button
                                variant={"secondary"}
                                size={"sm"}
                                text={INSERT_TEXT}
                                disabled={vm.readOnly}
                            />
                        }
                    >
                        {vm.placeholdersLoading ? <Loader size={"sm"} /> : null}
                        {vm.placeholdersError ? (
                            <DropdownMenu.Label text={vm.placeholdersError} />
                        ) : null}
                        {vm.placeholders.map(placeholder => (
                            <DropdownMenu.Item
                                key={placeholder.key}
                                onClick={() => presenter.insert(placeholder.key)}
                                text={
                                    <>
                                        <Text>{`${placeholder.label} {${placeholder.key}}`}</Text>
                                        {placeholder.warning ? (
                                            <Text size={"sm"} as={"div"}>
                                                {placeholder.warning.message}
                                            </Text>
                                        ) : null}
                                    </>
                                }
                            />
                        ))}
                    </DropdownMenu>
                    {vm.canPreview ? (
                        <Button
                            variant={"ghost"}
                            size={"sm"}
                            text={PREVIEW_TEXT}
                            disabled={vm.previewLoading}
                            onClick={() => presenter.preview()}
                        />
                    ) : null}
                </div>
            )}
            {showPreview && vm.previewUrl ? <Code>{vm.previewUrl}</Code> : null}
            {showPreview && vm.previewMessage ? <Text>{vm.previewMessage}</Text> : null}
            {showPreview && vm.previewWarnings.length > 0 ? (
                <Alert type={"warning"}>{vm.previewWarnings.join(" ")}</Alert>
            ) : null}
        </div>
    );
});
