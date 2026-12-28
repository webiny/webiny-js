import React from "react";
import { useCallback } from "react";
import { useEffect } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { AutoComplete } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { StoredEntryId } from "@webiny/navigation-menus/admin/domain/StoredEntryId.js";
import { WbPageDescription } from "~/admin/domain/WbPageDescription.js";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";
import { WbPageFormPresenterFeature } from "~/admin/presentation/WbPageForm/feature.js";
import { PageOption } from "./PageOption.js";
import { PageTags } from "./PageTags.js";

const MISSING_TEXT = "This page no longer exists or you can't open it.";
const FAILED_TEXT = "The page could not be loaded.";
const EMPTY_TEXT = "No pages found.";
const LOADING_TEXT = "Loading…";

export const WbPageForm = createReactiveComponent((props: NodeDataFormProps) => {
    const { data, onChange, errors, readOnly, language, onTargetTitle, languageLabel } = props;
    const { presenter } = useFeature(WbPageFormPresenterFeature);
    const { vm } = presenter;
    const entryId = StoredEntryId.from(data).toValue();

    useEffect(() => {
        presenter.init({ entryId, language, onTargetTitle });
    }, [presenter, entryId, language, onTargetTitle]);

    useEffect(() => {
        return () => presenter.dispose();
    }, [presenter]);

    const onValueChange = useCallback(
        (value: string) => {
            const next = presenter.select(value);
            if (next) {
                onChange(next.data, next.title);
            }
        },
        [presenter, onChange]
    );

    const optionRenderer = useCallback(
        (page: WbPageOption) => <PageOption page={page} languageLabel={languageLabel} />,
        [languageLabel]
    );

    const onValueSearch = useCallback((text: string) => presenter.setSearch(text), [presenter]);

    const error = errors.entryId;
    const found = vm.found;

    return (
        <div className={"flex flex-col gap-sm"}>
            <div data-node-field={"entryId"}>
                <AutoComplete
                    label={"Page"}
                    required={true}
                    disabled={readOnly}
                    value={vm.fieldValue}
                    options={vm.fieldOptions}
                    optionRenderer={optionRenderer}
                    onValueChange={onValueChange}
                    onValueSearch={onValueSearch}
                    shouldFilter={false}
                    loading={vm.searching}
                    placeholder={vm.pickedState === "loading" ? LOADING_TEXT : undefined}
                    emptyMessage={vm.searchError ?? EMPTY_TEXT}
                    description={
                        found ? (
                            <span className={"flex items-center gap-sm"}>
                                {WbPageDescription.from(found, languageLabel).toString()}
                                <PageTags page={found} languageLabel={languageLabel} />
                            </span>
                        ) : undefined
                    }
                    validation={error ? { isValid: false, message: error } : undefined}
                />
            </div>
            {vm.pickedState === "missing" ? (
                <Alert type={"warning"} variant={"subtle"} size={"sm"}>
                    {MISSING_TEXT}
                </Alert>
            ) : null}
            {vm.pickedState === "failed" ? (
                <Alert type={"danger"} variant={"subtle"} size={"sm"}>
                    {FAILED_TEXT}
                </Alert>
            ) : null}
        </div>
    );
});

WbPageForm.displayName = "WbPageForm";
