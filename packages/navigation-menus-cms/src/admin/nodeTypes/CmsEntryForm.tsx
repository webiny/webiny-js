import React from "react";
import { useCallback } from "react";
import { useEffect } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { AutoComplete } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { StoredEntryId } from "@webiny/navigation-menus/admin/domain/StoredEntryId.js";
import { StoredModelId } from "~/admin/domain/StoredModelId.js";
import { ModelSelect } from "~/admin/ModelSelect.js";
import { CmsEntryFormPresenterFeature } from "~/admin/presentation/CmsEntryForm/feature.js";
import { EntryOption } from "./EntryOption.js";
import { EntryStatus } from "./EntryStatus.js";

const MISSING_TEXT = "This entry no longer exists or you can't open it.";
const FAILED_TEXT = "The entry could not be loaded.";
const EMPTY_TEXT = "No entries found.";
const LOADING_TEXT = "Loading…";
const MODEL_MISSING_TEXT = "The model of this entry no longer exists.";

export const CmsEntryForm = createReactiveComponent((props: NodeDataFormProps) => {
    const { data, onChange, errors, readOnly, onTargetTitle } = props;
    const { presenter } = useFeature(CmsEntryFormPresenterFeature);
    const { vm } = presenter;
    const modelId = StoredModelId.from(data).toValue();
    const entryId = StoredEntryId.from(data).toValue();

    useEffect(() => {
        presenter.init({ modelId, entryId, onTargetTitle });
    }, [presenter, modelId, entryId, onTargetTitle]);

    useEffect(() => {
        return () => presenter.dispose();
    }, [presenter]);

    // A null name after the models load: the stored model is not among them.
    const onModelName = useCallback(
        (name: string | null) => presenter.setModelMissing(name === null && modelId !== null),
        [presenter, modelId]
    );

    const onChangeModel = useCallback(() => {
        presenter.clearModel();
        onChange({});
    }, [presenter, onChange]);

    const onModelChange = useCallback(
        (next: string) => {
            if (next === modelId) {
                return;
            }
            onChange({ ...presenter.setModel(next) });
        },
        [presenter, modelId, onChange]
    );

    const onValueChange = useCallback(
        (value: string) => {
            const next = presenter.select(value);
            if (next) {
                onChange(next.data, next.title);
            }
        },
        [presenter, onChange]
    );

    const onValueSearch = useCallback((text: string) => presenter.setSearch(text), [presenter]);

    const error = errors.entryId;

    if (vm.modelMissing) {
        return (
            <Alert
                type={"warning"}
                variant={"subtle"}
                size={"sm"}
                actions={
                    <Alert.Action text={"Change"} disabled={readOnly} onClick={onChangeModel} />
                }
            >
                {MODEL_MISSING_TEXT}
            </Alert>
        );
    }

    return (
        <div className={"flex flex-col gap-sm"}>
            <ModelSelect
                value={modelId ?? ""}
                onChange={onModelChange}
                onNameChange={onModelName}
                error={errors.modelId}
                readOnly={readOnly}
            />
            <div data-node-field={"entryId"}>
                <AutoComplete
                    label={"Entry"}
                    required={true}
                    disabled={readOnly || !modelId}
                    value={vm.fieldValue}
                    options={vm.fieldOptions}
                    optionRenderer={EntryOption}
                    onValueChange={onValueChange}
                    onValueSearch={onValueSearch}
                    shouldFilter={false}
                    loading={vm.searching}
                    placeholder={vm.pickedState === "loading" ? LOADING_TEXT : undefined}
                    emptyMessage={vm.searchError ?? EMPTY_TEXT}
                    description={vm.found ? <EntryStatus entry={vm.found} /> : undefined}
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

CmsEntryForm.displayName = "CmsEntryForm";
