import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import { Separator } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { SelectOptionDto } from "@webiny/admin-ui";
import { FilterModeSwitch } from "@webiny/navigation-menus/admin/presentation/ListQuery/FilterModeSwitch.js";
import { ListLimitField } from "@webiny/navigation-menus/admin/presentation/ListQuery/ListLimitField.js";
import type { CmsEntryListFormPresenter } from "~/admin/presentation/CmsEntryListForm/abstractions.js";
import { CmsEntryListWhere } from "./CmsEntryListWhere.js";

const MATCH_OPTIONS: SelectOptionDto[] = [
    { label: "all", value: "all" },
    { label: "any", value: "any" }
];

export interface CmsEntryListQueryFieldsProps {
    presenter: CmsEntryListFormPresenter.Interface;
    readOnly: boolean;
}

/** A described model's filter, sort and limit fields. */
export const CmsEntryListQueryFields = createReactiveComponent(
    ({ presenter, readOnly }: CmsEntryListQueryFieldsProps) => {
        const { vm } = presenter;
        const { query } = vm;
        const sortError = vm.errors.sort;

        return (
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
                                presenter.setMatch(value === "any" ? "any" : "all")
                            }
                        />
                        <Text>{"of these conditions"}</Text>
                    </div>
                ) : null}
                <FilterModeSwitch
                    mode={query.mode}
                    conditionsDisabled={!query.representable}
                    readOnly={readOnly}
                    onChange={mode => presenter.setMode(mode)}
                />
                <div data-node-field={"where"}>
                    <CmsEntryListWhere presenter={presenter} readOnly={readOnly} />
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
                        options={vm.sortOptions}
                        value={vm.sortField ?? undefined}
                        validation={sortError ? { isValid: false, message: sortError } : undefined}
                        disabled={readOnly}
                        onChange={(value: string) => presenter.setSortField(value)}
                    />
                </div>
                <Select
                    label={"Order"}
                    displayResetAction={false}
                    options={vm.orderOptions}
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
        );
    }
);
