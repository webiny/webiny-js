import React, { useEffect } from "react";
import { observer } from "mobx-react-lite";
import { Alert, Select, Separator, Text } from "@webiny/admin-ui";
import type { SelectOptionDto } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import type { ConditionMatch } from "@webiny/navigation-menus/admin/domain/listQuery/QueryRow.js";
import { ConditionBuilder } from "@webiny/navigation-menus/admin/presentation/ListQuery/ConditionBuilder.js";
import { FilterModeSwitch } from "@webiny/navigation-menus/admin/presentation/ListQuery/FilterModeSwitch.js";
import { ListLimitField } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListLimitField.js";
import { RawWhereEditor } from "@webiny/navigation-menus/admin/presentation/ListQuery/RawWhereEditor.js";
import { notAvailableOptions } from "@webiny/navigation-menus/admin/presentation/ListQuery/notAvailableOptions.js";
import type { ListQueryMode } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListQueryMode.js";
import { ModelSelect } from "~/admin/ModelSelect.js";
import { CmsEntryListFormPresenterFeature } from "~/admin/presentation/CmsEntryListForm/feature.js";
import type { CmsEntryListFormVm } from "~/admin/presentation/CmsEntryListForm/abstractions.js";

const CONDITIONS_NOTE = "Only fields the API can filter by are listed.";

const MATCH_OPTIONS: SelectOptionDto[] = [
    { label: "all", value: "all" },
    { label: "any", value: "any" }
];

// Placeholders (Decision 11).
const DATE_ORDER_OPTIONS: SelectOptionDto[] = [
    { label: "Newest first", value: "DESC" },
    { label: "Oldest first", value: "ASC" }
];
const ORDER_OPTIONS: SelectOptionDto[] = [
    { label: "Ascending", value: "ASC" },
    { label: "Descending", value: "DESC" }
];

/** The sortable fields, then a stored sort field they cannot show. */
const sortOptions = (vm: CmsEntryListFormVm): SelectOptionDto[] => {
    const options = vm.sortFields.map(field => ({ label: field.label, value: field.id }));
    return notAvailableOptions(options, vm.sortField ? [vm.sortField] : []);
};

/** "Newest first" / "Oldest first" for a date field, "Ascending" / "Descending" otherwise. */
const orderOptions = (vm: CmsEntryListFormVm): SelectOptionDto[] => {
    const field = vm.sortFields.find(item => item.id === vm.sortField);
    return field?.valueType === "date" ? DATE_ORDER_OPTIONS : ORDER_OPTIONS;
};

const invalid = (message: string | null) => {
    return message ? { isValid: false, message } : undefined;
};

/** The target title is the entries', not the model's name. */
const ignoreModelName = (): void => undefined;

export const CmsEntryListForm = observer((props: NodeDataFormProps) => {
    const { data, onChange, errors, readOnly } = props;
    const { presenter } = useFeature(CmsEntryListFormPresenterFeature);
    const { vm } = presenter;
    const { query } = vm;

    useEffect(() => {
        presenter.init({ data, errors, onChange });
        return () => presenter.dispose();
        // Mount only; later props go through `update`.
    }, [presenter]);

    useEffect(() => {
        presenter.update({ data, errors, onChange });
    }, [presenter, data, errors, onChange]);

    const onMode = (mode: ListQueryMode) => {
        query.setMode(mode);
        presenter.writeQuery();
    };

    const onMatch = (match: ConditionMatch) => {
        query.setMatch(match);
        presenter.writeQuery();
    };

    // Described models always list the folder and the system dates. The folders come first: a
    // stored folder condition would read "not available" until they answer.
    const described = vm.fields.length > 0 && !vm.foldersLoading;

    return (
        <div className={"flex flex-col gap-lg"}>
            <ModelSelect
                value={vm.modelId}
                onChange={modelId => presenter.setModel(modelId)}
                onNameChange={ignoreModelName}
                error={vm.modelError ?? undefined}
                readOnly={readOnly}
            />
            {described ? (
                <>
                    <Separator>{"Filter"}</Separator>
                    {query.mode === "conditions" ? (
                        <div className={"flex items-center gap-sm"}>
                            <Text>{"Entries matching"}</Text>
                            <Select
                                width={"auto"}
                                displayResetAction={false}
                                options={MATCH_OPTIONS}
                                value={query.match}
                                disabled={readOnly}
                                onChange={(value: string) =>
                                    onMatch(value === "any" ? "any" : "all")
                                }
                            />
                            <Text>{"of these conditions"}</Text>
                        </div>
                    ) : null}
                    <FilterModeSwitch
                        mode={query.mode}
                        conditionsDisabled={!query.representable}
                        readOnly={readOnly}
                        onChange={onMode}
                    />
                    {query.mode === "conditions" ? (
                        <ConditionBuilder
                            fields={vm.fields}
                            rows={query.rows}
                            errors={vm.errors.conditions}
                            readOnly={readOnly || vm.loading}
                            note={CONDITIONS_NOTE}
                            onAdd={() => query.addRow()}
                            onRemove={key => {
                                query.removeRow(key);
                                presenter.writeQuery();
                            }}
                            onField={(key, fieldId) => {
                                query.setField(key, fieldId);
                                presenter.writeQuery();
                            }}
                            onOperator={(key, operator) => {
                                query.setOperator(key, operator);
                                presenter.writeQuery();
                            }}
                            onValue={(key, input) => {
                                query.setValue(key, input);
                                presenter.writeQuery();
                            }}
                        />
                    ) : (
                        <RawWhereEditor
                            text={query.rawText}
                            error={query.rawError}
                            serverErrors={vm.errors.raw}
                            readOnly={readOnly}
                            note={query.rawNote}
                            onChange={text => query.setRawText(text)}
                            onBlur={() => {
                                query.commitRaw();
                                presenter.writeQuery();
                            }}
                        />
                    )}
                    {vm.foldersError ? (
                        <Alert type={"danger"} variant={"subtle"} size={"sm"}>
                            {vm.foldersError}
                        </Alert>
                    ) : null}
                    <Separator>{"Order and size"}</Separator>
                    <Select
                        label={"Sort by"}
                        displayResetAction={false}
                        options={sortOptions(vm)}
                        value={vm.sortField ?? undefined}
                        validation={invalid(vm.errors.sort)}
                        disabled={readOnly}
                        onChange={(value: string) => presenter.setSortField(value)}
                    />
                    <Select
                        label={"Order"}
                        displayResetAction={false}
                        options={orderOptions(vm)}
                        value={vm.sortDirection}
                        disabled={readOnly || !vm.sortField}
                        onChange={(value: string) =>
                            presenter.setSortDirection(value === "ASC" ? "ASC" : "DESC")
                        }
                    />
                    <ListLimitField
                        value={vm.limitText}
                        maxLimit={vm.maxLimit}
                        error={vm.errors.limit}
                        readOnly={readOnly}
                        onChange={text => presenter.setLimit(text)}
                    />
                </>
            ) : null}
        </div>
    );
});

CmsEntryListForm.displayName = "CmsEntryListForm";
