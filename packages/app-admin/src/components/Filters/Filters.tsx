import React from "react";
import { Separator } from "@webiny/admin-ui";
import type { FormOnSubmit } from "@webiny/form";
import type { FormProps } from "@webiny/form";
import type { GenericFormData } from "@webiny/form";
import { Form } from "@webiny/form";

type Filter = {
    name: string;
    element: React.ReactElement;
};

const GRID_COLUMNS = 4;

export type GenericFiltersData = GenericFormData;

export type FiltersOnSubmit<T extends GenericFiltersData = GenericFiltersData> = FormOnSubmit<T>;

export interface FiltersProps<T extends GenericFormData = GenericFormData> extends Pick<
    FormProps<T>,
    "data" | "onChange"
> {
    filters: Filter[];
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
                                <div key={filter.name} className={"empty:hidden min-w-0"}>
                                    {filter.element}
                                </div>
                            ))}
                            {props.children && (
                                // Children (e.g. advanced search) take the rest of the row.
                                <div
                                    className={"min-w-0"}
                                    style={{
                                        gridColumn: `span ${
                                            GRID_COLUMNS - (props.filters.length % GRID_COLUMNS)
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
