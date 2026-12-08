import React from "react";
import { cn } from "~/utils.js";
import { makeDecoratable } from "~/utils.js";
import type { CheckboxItemDto } from "~/Checkbox/index.js";
import type { CheckboxItemFormatted } from "~/Checkbox/index.js";
import { CheckboxPrimitiveRenderer } from "~/Checkbox/index.js";
import { useCheckboxGroup } from "./useCheckboxGroup.js";

interface CheckboxGroupPrimitiveProps<TValue = any> {
    /**
     * Array of checkbox items.
     */
    items: CheckboxItemDto[];
    /**
     * Callback function called when the checkbox values change.
     */
    onChange?: (values: TValue[]) => void;
    /**
     * Array of selected checkbox values.
     */
    value?: TValue[];
    /**
     * Is checkbox group disabled?
     */
    disabled?: boolean;
    /**
     * The id of the label that names the group.
     */
    "aria-labelledby"?: string;
}

interface CheckboxGroupPrimitiveVm {
    items: CheckboxItemFormatted[];
}

type CheckboxGroupPrimitiveRendererProps<TValue = any> = CheckboxGroupPrimitiveVm & {
    changeChecked: (value: TValue) => void;
    disabled?: boolean;
    "aria-labelledby"?: string;
};

/**
 * Checkbox Group Renderer
 */
const DecoratableCheckboxGroupPrimitiveRenderer = ({
    items,
    changeChecked,
    disabled,
    "aria-labelledby": labelledBy
}: CheckboxGroupPrimitiveRendererProps) => {
    return (
        <div
            role={"group"}
            aria-labelledby={labelledBy}
            className={cn("grid gap-sm-extra py-xs-plus")}
        >
            {items.map(item => (
                <CheckboxPrimitiveRenderer
                    key={item.id}
                    {...item}
                    disabled={disabled ?? item.disabled}
                    changeChecked={() => changeChecked(item.value)}
                />
            ))}
        </div>
    );
};
const CheckboxGroupPrimitiveRenderer = makeDecoratable(
    "CheckboxGroupPrimitiveRenderer",
    DecoratableCheckboxGroupPrimitiveRenderer
);

/**
 * Checkbox Group
 */
const DecoratableCheckboxGroupPrimitive = (props: CheckboxGroupPrimitiveProps) => {
    const { vm, changeChecked } = useCheckboxGroup(props);
    return (
        <CheckboxGroupPrimitiveRenderer
            {...vm}
            changeChecked={changeChecked}
            disabled={props.disabled}
            aria-labelledby={props["aria-labelledby"]}
        />
    );
};
const CheckboxGroupPrimitive = makeDecoratable(
    "CheckboxGroupPrimitive",
    DecoratableCheckboxGroupPrimitive
);

export {
    CheckboxGroupPrimitive,
    CheckboxGroupPrimitiveRenderer,
    type CheckboxGroupPrimitiveProps,
    type CheckboxGroupPrimitiveRendererProps,
    type CheckboxGroupPrimitiveVm
};
