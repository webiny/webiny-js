import React from "react";
import { useEffect } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Label } from "@webiny/admin-ui";
import { SegmentedControl } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import type { SelectOptionDto } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { ConditionBuilder } from "@webiny/navigation-menus/admin/presentation/ListQuery/ConditionBuilder.js";
import { FilterModeSwitch } from "@webiny/navigation-menus/admin/presentation/ListQuery/FilterModeSwitch.js";
import { ListLimitField } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListLimitField.js";
import { RawWhereEditor } from "@webiny/navigation-menus/admin/presentation/ListQuery/RawWhereEditor.js";
import { notAvailableOptions } from "@webiny/navigation-menus/admin/presentation/ListQuery/notAvailableOptions.js";
import type { ListQueryMode } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListQueryMode.js";
import { ROOT_FOLDER_ID } from "~/admin/domain/ROOT_FOLDER_ID.js";
import { WbPageListFormPresenterFeature } from "~/admin/presentation/WbPageListForm/feature.js";
import type { WbPageListFormVm } from "~/admin/presentation/WbPageListForm/abstractions.js";
import type { WbPageListSort } from "~/admin/presentation/WbPageListForm/abstractions.js";

/** The "All folders" option; a Select option cannot have an empty value. */
const ALL_FOLDERS = "__all__";
const FOLDER_NOTE = "Only pages directly in this folder. Pages in its subfolders are not included.";

const ORDER_ITEMS = [
    { id: "publishedOn_DESC", label: "Newest first", value: "publishedOn_DESC" },
    { id: "publishedOn_ASC", label: "Oldest first", value: "publishedOn_ASC" }
];

const isSort = (value: string): value is WbPageListSort => {
    return ORDER_ITEMS.some(item => item.value === value);
};

/** "All folders" and "Home", the folders, then a stored folder they cannot show (once loaded). */
const folderOptions = (vm: WbPageListFormVm): SelectOptionDto[] => {
    const options = [
        { label: "All folders", value: ALL_FOLDERS },
        { label: "Home", value: ROOT_FOLDER_ID },
        ...vm.folders.map(folder => ({ label: folder.label, value: folder.id }))
    ];
    if (vm.foldersLoading) {
        return options;
    }
    return notAvailableOptions(options, vm.folderId ? [vm.folderId] : []);
};

const invalid = (message: string | null) => {
    return message ? { isValid: false, message } : undefined;
};

export const WbPageListForm = createReactiveComponent((props: NodeDataFormProps) => {
    const { data, onChange, errors, readOnly, onKeep, kept, showUnfinished, saveAttempt } = props;
    const { presenter } = useFeature(WbPageListFormPresenterFeature);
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

    return (
        <div className={"flex flex-col gap-lg"}>
            {vm.describeError ? (
                <Alert type={"danger"} variant={"subtle"} size={"sm"}>
                    {vm.describeError}
                </Alert>
            ) : null}
            {query.mode === "conditions" ? (
                <Select
                    label={"Folder"}
                    displayResetAction={false}
                    options={folderOptions(vm)}
                    value={vm.folderId ?? ALL_FOLDERS}
                    note={FOLDER_NOTE}
                    validation={invalid(vm.errors.folder ?? vm.foldersError)}
                    disabled={readOnly}
                    onChange={(value: string) =>
                        presenter.setFolder(value === ALL_FOLDERS ? null : value)
                    }
                />
            ) : null}
            <FilterModeSwitch
                mode={query.mode}
                conditionsDisabled={!query.representable}
                readOnly={readOnly}
                onChange={onMode}
            />
            {query.mode === "conditions" ? (
                <div data-node-field={"where"} className={"flex flex-col gap-sm"}>
                    <Label text={"Conditions"} description={"Pages matching all of these"} />
                    <ConditionBuilder
                        fields={vm.fields}
                        rows={query.rows}
                        unfinished={query.unfinished}
                        errors={vm.errors.conditions}
                        readOnly={readOnly || vm.loading}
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
                </div>
            ) : (
                <div data-node-field={"where"}>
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
                </div>
            )}
            <div data-node-field={"sort"}>
                <SegmentedControl
                    label={"Order"}
                    description={"By first published date"}
                    items={ORDER_ITEMS}
                    value={vm.sort ?? ""}
                    validation={invalid(vm.errors.sort)}
                    disabled={readOnly}
                    onChange={(value: string) => {
                        if (isSort(value)) {
                            presenter.setSort(value);
                        }
                    }}
                />
            </div>
            <div data-node-field={"limit"}>
                <ListLimitField
                    value={vm.limitText}
                    maxLimit={vm.maxLimit}
                    error={vm.errors.limit}
                    readOnly={readOnly}
                    onChange={text => presenter.setLimit(text)}
                />
            </div>
        </div>
    );
});

WbPageListForm.displayName = "WbPageListForm";
