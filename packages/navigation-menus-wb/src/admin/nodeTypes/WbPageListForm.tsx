import React from "react";
import { useEffect } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { SegmentedControl } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app";
import type { NodeDataFormProps } from "@webiny/navigation-menus/exports/admin/navigation-menus.js";
import { FilterModeSwitch } from "@webiny/navigation-menus/admin/presentation/ListQuery/FilterModeSwitch.js";
import { ListLimitField } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListLimitField.js";
import { WbPageListFormPresenterFeature } from "~/admin/presentation/WbPageListForm/feature.js";
import { WbPageListWhere } from "./WbPageListWhere.js";

const FOLDER_NOTE = "Only pages directly in this folder. Pages in its subfolders are not included.";

const ORDER_ITEMS = [
    { id: "publishedOn_DESC", label: "Newest first", value: "publishedOn_DESC" },
    { id: "publishedOn_ASC", label: "Oldest first", value: "publishedOn_ASC" }
];

export const WbPageListForm = createReactiveComponent((props: NodeDataFormProps) => {
    const { data, onChange, errors, readOnly, onKeep, kept, showUnfinished, saveAttempt } = props;
    const { presenter } = useFeature(WbPageListFormPresenterFeature);
    const { vm, form } = presenter;
    const { query } = form;

    useEffect(() => {
        presenter.init({ data, errors, onChange, onKeep, kept, showUnfinished, saveAttempt });
        return () => presenter.dispose();
        // Mount only; later props go through `update`.
    }, [presenter]);

    useEffect(() => {
        presenter.update({ data, errors, onChange, onKeep, kept, showUnfinished, saveAttempt });
        // `kept` and `showUnfinished` are read on mount only.
    }, [presenter, data, errors, onChange, onKeep, saveAttempt]);

    const folderError = vm.folderError;
    const sortError = vm.errors.sort;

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
                    options={vm.folderOptions}
                    value={vm.folderValue}
                    note={FOLDER_NOTE}
                    validation={folderError ? { isValid: false, message: folderError } : undefined}
                    disabled={readOnly}
                    onChange={(value: string) => presenter.selectFolder(value)}
                />
            ) : null}
            <FilterModeSwitch
                mode={query.mode}
                conditionsDisabled={!query.representable}
                readOnly={readOnly}
                onChange={mode => form.setMode(mode)}
            />
            <WbPageListWhere presenter={presenter} readOnly={readOnly} />
            <div data-node-field={"sort"}>
                <SegmentedControl
                    label={"Order"}
                    description={"By first published date"}
                    items={ORDER_ITEMS}
                    value={vm.sort ?? ""}
                    validation={sortError ? { isValid: false, message: sortError } : undefined}
                    disabled={readOnly}
                    onChange={(value: string) => presenter.setSort(value)}
                />
            </div>
            <div data-node-field={"limit"}>
                <ListLimitField
                    value={form.limitText}
                    maxLimit={vm.maxLimit}
                    error={vm.errors.limit}
                    readOnly={readOnly}
                    onChange={text => form.setLimit(text)}
                />
            </div>
        </div>
    );
});

WbPageListForm.displayName = "WbPageListForm";
