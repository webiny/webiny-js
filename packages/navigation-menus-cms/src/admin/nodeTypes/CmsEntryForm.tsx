import React from "react";
import { useCallback } from "react";
import { useEffect } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { AutoComplete } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";
import { ModelSelect } from "~/admin/ModelSelect.js";
import { CmsEntryFormPresenterFeature } from "~/admin/presentation/CmsEntryForm/feature.js";
import type { CmsEntryFormVm } from "~/admin/presentation/CmsEntryForm/abstractions.js";

const MISSING_TEXT = "This entry no longer exists or you can't open it.";
const FAILED_TEXT = "The entry could not be loaded.";
const EMPTY_TEXT = "No entries found.";
const LOADING_TEXT = "Loading…";
const MODEL_MISSING_TEXT = "The model of this entry no longer exists.";

/** An admin-ui AutoComplete option; `item` is what `optionRenderer` gets. */
interface EntryAutoCompleteOption {
    label: string;
    value: string;
    item?: CmsEntryOption;
}

interface EntryStatusProps {
    entry: CmsEntryOption;
}

/** "Published" when the entry has a published revision, else "Draft". */
const EntryStatus = ({ entry }: EntryStatusProps) => {
    if (entry.published) {
        return <Tag content={"Published"} variant={"success-light"} />;
    }
    return <Tag content={"Draft"} variant={"neutral-muted"} />;
};

const EntryOption = (entry: CmsEntryOption) => {
    return (
        <div className={"flex items-center gap-sm"}>
            <Text>{entry.title}</Text>
            <EntryStatus entry={entry} />
        </div>
    );
};

const toOption = (entry: CmsEntryOption): EntryAutoCompleteOption => ({
    label: entry.title,
    value: entry.entryId,
    item: entry
});

/**
 * The field's value: the stored id, shown as its own label while the read-back runs. The
 * AutoComplete takes the option's label again when the loading placeholder goes, so the title
 * replaces the id once the entry is read.
 */
const shownValue = (vm: CmsEntryFormVm, entryId: string | null): string | undefined => {
    if (!entryId || vm.pickedState === "none") {
        return undefined;
    }
    return entryId;
};

/**
 * The searched entries, with the stored entry first so the field shows it: the read-back entry,
 * or the bare id when it cannot be read. Once the user searches, the stored entry stays only when
 * the search returned it, so a failed or empty search shows its message instead of the stored entry.
 */
const autoCompleteOptions = (
    vm: CmsEntryFormVm,
    entryId: string | null
): EntryAutoCompleteOption[] => {
    const options = vm.options.map(toOption);
    const value = shownValue(vm, entryId);
    if (!value || vm.search !== "" || vm.options.some(entry => entry.entryId === value)) {
        return options;
    }
    const stored = vm.picked ? toOption(vm.picked) : { label: value, value };
    return [stored, ...options];
};

const storedString = (value: unknown): string | null => {
    return typeof value === "string" && value !== "" ? value : null;
};

export const CmsEntryForm = createReactiveComponent((props: NodeDataFormProps) => {
    const { data, onChange, errors, readOnly, onTargetTitle } = props;
    const { presenter } = useFeature(CmsEntryFormPresenterFeature);
    const { vm } = presenter;
    const modelId = storedString(data.modelId);
    const entryId = storedString(data.entryId);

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

    const options = autoCompleteOptions(vm, entryId);

    const onValueChange = useCallback(
        (value: string) => {
            if (value === entryId) {
                return;
            }
            const entry = options.find(option => option.value === value)?.item;
            if (!entry) {
                onChange(modelId ? { modelId } : {});
                return;
            }
            onChange({ ...presenter.pick(entry) });
        },
        [presenter, options, modelId, entryId, onChange]
    );

    const onValueSearch = useCallback((text: string) => presenter.setSearch(text), [presenter]);

    const error = errors.entryId;
    const picked = vm.pickedState === "found" ? vm.picked : null;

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
                    value={shownValue(vm, entryId)}
                    options={options}
                    optionRenderer={EntryOption}
                    onValueChange={onValueChange}
                    onValueSearch={onValueSearch}
                    shouldFilter={false}
                    loading={vm.searching}
                    placeholder={vm.pickedState === "loading" ? LOADING_TEXT : undefined}
                    emptyMessage={vm.searchError ?? EMPTY_TEXT}
                    description={picked ? <EntryStatus entry={picked} /> : undefined}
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
