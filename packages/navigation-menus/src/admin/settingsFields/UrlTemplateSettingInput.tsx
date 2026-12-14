import React from "react";
import { useEffect } from "react";
import { useLayoutEffect } from "react";
import { useRef } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app";
import { Alert } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { Loader } from "@webiny/admin-ui";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import { UrlTemplateInputPresenterFeature } from "~/admin/presentation/UrlTemplateInput/feature.js";
import { PlaceholdersRow } from "./PlaceholdersRow.js";

const UPDATING_PREVIEW_TEXT = "Updating preview…";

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
    baseUrl,
    trailingSlash = null,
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
            baseUrl,
            trailingSlash,
            onChange: next => onChange(next)
        });
    }, [
        presenter,
        settingKey,
        text,
        JSON.stringify(context),
        readOnly,
        inherited,
        baseUrl,
        trailingSlash,
        onChange
    ]);

    useEffect(() => {
        return () => presenter.dispose();
    }, [presenter]);

    // A press outside blurs the input before its click: the presenter keeps the row until it ends.
    useEffect(() => {
        // Only a primary press clicks; a context menu often swallows the release, so it ends the press.
        const onPointerDown = (event: PointerEvent): void => {
            if (event.button === 0) {
                presenter.pointerDown();
            }
        };
        const onPointerUp = (): void => presenter.pointerUp();
        document.addEventListener("pointerdown", onPointerDown, true);
        document.addEventListener("pointerup", onPointerUp, true);
        document.addEventListener("pointercancel", onPointerUp, true);
        document.addEventListener("contextmenu", onPointerUp, true);
        return () => {
            document.removeEventListener("pointerdown", onPointerDown, true);
            document.removeEventListener("pointerup", onPointerUp, true);
            document.removeEventListener("pointercancel", onPointerUp, true);
            document.removeEventListener("contextmenu", onPointerUp, true);
        };
    }, [presenter]);

    const { vm } = presenter;
    // An inherited row shows no preview: a result from before a reset would describe another value.
    const showPreview = !inherited;

    const rowRef = useRef<HTMLDivElement>(null);
    const fieldRef = useRef<HTMLDivElement>(null);
    // Where the caret goes once the inserted value is rendered; null: leave it.
    const caretRef = useRef<number | null>(null);
    // A quick button reached by keyboard has the focus: the input takes it back with the caret.
    const refocusRef = useRef(false);
    // The caret of an insert from the full menu, set once the menu has closed.
    const menuCaretRef = useRef<number | null>(null);

    useLayoutEffect(() => {
        const caret = caretRef.current;
        caretRef.current = null;
        const element = fieldRef.current?.querySelector("input");
        if (caret === null || !element) {
            return;
        }
        if (refocusRef.current) {
            refocusRef.current = false;
            element.focus();
        }
        element.setSelectionRange(caret, caret);
    }, [vm.value]);

    // The input keeps its selection while a placeholder button or the menu has the focus.
    const insert = (key: string, fromMenu: boolean): void => {
        const element = fieldRef.current?.querySelector("input");
        const start = element?.selectionStart ?? vm.value.length;
        const end = element?.selectionEnd ?? start;
        const before = vm.value;
        const caret = presenter.insert(key, start, end);
        if (presenter.vm.value === before) {
            caretRef.current = null;
            menuCaretRef.current = null;
            return;
        }
        caretRef.current = caret;
        refocusRef.current = !fromMenu && document.activeElement !== element;
        menuCaretRef.current = fromMenu ? caret : null;
    };

    // The menu would return the focus to its trigger: after an insert it goes to the input.
    const onMenuCloseAutoFocus = (event: Event): void => {
        const caret = menuCaretRef.current;
        menuCaretRef.current = null;
        const element = fieldRef.current?.querySelector("input");
        if (caret === null || !element) {
            return;
        }
        event.preventDefault();
        element.focus();
        element.setSelectionRange(caret, caret);
    };

    // Only the input and the placeholder row start a focus visit, not the note's actions.
    const onFocus = (event: React.FocusEvent<HTMLDivElement>): void => {
        const target = event.target;
        if (target instanceof HTMLInputElement || rowRef.current?.contains(target)) {
            presenter.focus();
        }
    };

    // Focus moving between the input and its placeholder row stays one focus visit.
    const onBlur = (event: React.FocusEvent<HTMLDivElement>): void => {
        const next = event.relatedTarget;
        if (next instanceof Node && event.currentTarget.contains(next)) {
            return;
        }
        presenter.blur();
    };

    // A click on a placeholder button keeps the focus (and the caret) in the input.
    const keepFocus = (event: React.MouseEvent<HTMLDivElement>): void => {
        event.preventDefault();
    };

    // The preview line sits above the incoming note, which carries the inherited row's action.
    let previewLine: React.ReactNode = null;
    if (showPreview && vm.previewLoading) {
        previewLine = (
            <span className={"flex items-center gap-xs"}>
                <Loader size={"xs"} />
                {UPDATING_PREVIEW_TEXT}
            </span>
        );
    } else if (showPreview && vm.previewLine) {
        previewLine = <div>{vm.previewLine}</div>;
    }
    let fieldNote: React.ReactNode = note;
    if (previewLine) {
        fieldNote = (
            <div className={"flex flex-col gap-xs"}>
                {previewLine}
                {note}
            </div>
        );
    }

    let previewWarnings: React.ReactNode = null;
    if (showPreview && vm.focused && vm.previewWarnings.length > 0) {
        previewWarnings = (
            <Alert type={"warning"} variant={"subtle"} size={"sm"}>
                {vm.previewWarnings.join(" ")}
            </Alert>
        );
    }

    return (
        <div ref={fieldRef} className={"flex flex-col gap-sm"} onFocus={onFocus} onBlur={onBlur}>
            <Input
                label={label}
                description={description ?? undefined}
                value={vm.value}
                onChange={next => presenter.setValue(next)}
                validation={error ? { isValid: false, message: error } : undefined}
                disabled={readOnly && !inherited}
                readOnly={inherited}
                variant={inherited ? "secondary" : "primary"}
                note={fieldNote}
            />
            <PlaceholdersRow
                vm={vm}
                rowRef={rowRef}
                onMouseDown={keepFocus}
                onInsert={insert}
                onMenuOpenChange={open => presenter.setMenuOpen(open)}
                onCloseAutoFocus={onMenuCloseAutoFocus}
            />
            {previewWarnings}
        </div>
    );
});
