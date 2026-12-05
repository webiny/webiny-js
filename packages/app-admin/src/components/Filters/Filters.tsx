import React from "react";
import { Separator } from "@webiny/admin-ui";
import type { FormOnSubmit, FormProps, GenericFormData } from "@webiny/form";
import { Form } from "@webiny/form";

export interface FilterDefinition {
    name: string;
    element: React.ReactElement;
    /** Grid columns the filter takes (1 to 4, default 1), for wide elements such as a segmented control. */
    span?: number;
}

const GRID_COLUMNS = 4;

const spanOf = (filter: FilterDefinition): number =>
    Math.min(Math.max(Math.trunc(filter.span ?? 1), 1), GRID_COLUMNS);

export type GenericFiltersData = GenericFormData;

export type FiltersOnSubmit<T extends GenericFiltersData = GenericFiltersData> = FormOnSubmit<T>;

export interface FiltersProps<T extends GenericFormData = GenericFormData> extends Pick<
    FormProps<T>,
    "data" | "onChange"
> {
    filters: FilterDefinition[];
    show: boolean;
    children?: React.ReactNode;
    ["data-testid"]?: string;
}

export const Filters = <T extends GenericFiltersData = GenericFiltersData>(
    props: FiltersProps<T>
) => {
    if (!props.show || !props.filters.length) {
        return null;
    }

    const usedColumns = props.filters.reduce((sum, filter) => sum + spanOf(filter), 0);

    return (
        <>
            <div
                className={"w-full bg-neutral-base px-md my-sm"}
                data-testid={props["data-testid"] || "filters-container"}
            >
                <Form data={props.data} onChange={props.onChange}>
                    {() => (
                        <div className={"w-full grid grid-cols-4 gap-sm items-center"}>
                            {props.filters.map(filter => (
                                <div
                                    key={filter.name}
                                    className={"empty:hidden min-w-0"}
                                    style={
                                        filter.span
                                            ? { gridColumn: `span ${spanOf(filter)}` }
                                            : undefined
                                    }
                                >
                                    {filter.element}
                                </div>
                            ))}
                            {props.children && (
                                // Children (e.g. advanced search) take the rest of the row.
                                <div
                                    className={"min-w-0"}
                                    style={{
                                        gridColumn: `span ${
                                            GRID_COLUMNS - (usedColumns % GRID_COLUMNS)
                                        }`
                                    }}
                                >
                                    {props.children}
                                </div>
                            )}
                        </div>
                    )}
                </Form>
            </div>
            <Separator />
        </>
    );
};
