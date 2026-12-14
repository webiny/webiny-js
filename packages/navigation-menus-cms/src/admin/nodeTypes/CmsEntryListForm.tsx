import React from "react";
import { useEffect } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import { Separator } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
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
import type { QueryFieldValueType } from "@webiny/navigation-menus/admin/domain/listQuery/QueryField.js";
import { CmsEntryListFormPresenterFeature } from "~/admin/presentation/CmsEntryListForm/feature.js";
import type { CmsEntryListFormVm } from "~/admin/presentation/CmsEntryListForm/abstractions.js";

const CONDITIONS_NOTE = "Only fields the API can filter by are listed.";

const MATCH_OPTIONS: SelectOptionDto[] = [
    { label: "all", value: "all" },
    { label: "any", value: "any" }
];

// Boolean fields are not sortable.
const DATE_ORDER_OPTIONS: SelectOptionDto[] = [
    { label: "Newest first", value: "DESC" },
    { label: "Oldest first", value: "ASC" }
];
const NUMBER_ORDER_OPTIONS: SelectOptionDto[] = [
    { label: "Smallest first", value: "ASC" },
    { label: "Largest first", value: "DESC" }
];
const TEXT_ORDER_OPTIONS: SelectOptionDto[] = [
    { label: "A to Z", value: "ASC" },
    { label: "Z to A", value: "DESC" }
];
const ORDER_OPTIONS_BY_TYPE: Partial<Record<QueryFieldValueType, SelectOptionDto[]>> = {
    date: DATE_ORDER_OPTIONS,
    dateOnly: DATE_ORDER_OPTIONS,
    number: NUMBER_ORDER_OPTIONS,
    text: TEXT_ORDER_OPTIONS,
    choice: TEXT_ORDER_OPTIONS
};
/** A sort field the description does not list. */
const ORDER_OPTIONS: SelectOptionDto[] = [
    { label: "Ascending", value: "ASC" },
    { label: "Descending", value: "DESC" }
];

/** The sortable fields, then a stored sort field they cannot show. */
const sortOptions = (vm: CmsEntryListFormVm): SelectOptionDto[] => {
    const options = vm.sortFields.map(field => ({ label: field.label, value: field.id }));
    return notAvailableOptions(options, vm.sortField ? [vm.sortField] : []);
};

/** The order words of the sort field's type; "Ascending" / "Descending" for an unlisted field. */
const orderOptions = (vm: CmsEntryListFormVm): SelectOptionDto[] => {
    const field = vm.sortFields.find(item => item.id === vm.sortField);
    if (!field) {
        return ORDER_OPTIONS;
    }
    return ORDER_OPTIONS_BY_TYPE[field.valueType] ?? ORDER_OPTIONS;
};

const invalid = (message: string | null) => {
    return message ? { isValid: false, message } : undefined;
};

export const CmsEntryListForm = createReactiveComponent((props: NodeDataFormProps) => {
    const { data, onChange, errors, readOnly, onKeep, kept, showUnfinished, saveAttempt } = props;
    const { presenter } = useFeature(CmsEntryListFormPresenterFeature);
    const { vm } = presenter;
    const { query } = vm;

    useEffect(() => {
        presenter.init({ data, errors, onChange, onKeep, kept, showUnfinished, saveAttempt });
        return () => presenter.dispose();
        // Mount only; later props go through `update`.
    }, [presenter]);

    useEffect(() => {
        presenter.update({ data, errors, onChange, onKeep, kept, showUnfinished, saveAttempt });
        // `kept` and `showUnfinished` are read on mount only.
    }, [presenter, data, errors, onChange, onKeep, saveAttempt]);

    const onMode = (mode: ListQueryMode) => {
        query.setMode(mode);
        presenter.writeQuery();
    };

    const onMatch = (match: ConditionMatch) => {
        query.setMatch(match);
        presenter.writeQuery();
    };

    /*
     * Described models always list the folder and the system dates. The folders come first: a
     * stored folder condition would read "not available" until they answer.
     */
    const described = vm.fields.length > 0 && !vm.foldersLoading;

    return (
        <div className={"flex flex-col gap-lg"}>
            {vm.describeError ? (
                <Alert type={"danger"} variant={"subtle"} size={"sm"}>
                    {vm.describeError}
                </Alert>
            ) : null}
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
                    <div data-node-field={"where"}>
                        {query.mode === "conditions" ? (
                            <ConditionBuilder
                                fields={vm.fields}
                                rows={query.rows}
                                unfinished={query.unfinished}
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
                    </div>
                    {vm.foldersError ? (
                        <Alert type={"danger"} variant={"subtle"} size={"sm"}>
                            {vm.foldersError}
                        </Alert>
                    ) : null}
                    <Separator>{"Order and size"}</Separator>
                    <div data-node-field={"sort"}>
                        <Select
                            label={"Sort by"}
                            displayResetAction={false}
                            options={sortOptions(vm)}
                            value={vm.sortField ?? undefined}
                            validation={invalid(vm.errors.sort)}
                            disabled={readOnly}
                            onChange={(value: string) => presenter.setSortField(value)}
                        />
                    </div>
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
                    <div data-node-field={"limit"}>
                        <ListLimitField
                            value={vm.limitText}
                            maxLimit={vm.maxLimit}
                            error={vm.errors.limit}
                            readOnly={readOnly}
                            onChange={text => presenter.setLimit(text)}
                        />
                    </div>
                </>
            ) : null}
        </div>
    );
});

CmsEntryListForm.displayName = "CmsEntryListForm";
