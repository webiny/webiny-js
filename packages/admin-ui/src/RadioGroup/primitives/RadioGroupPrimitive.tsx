import * as React from "react";
import { RadioGroup as RadioGroupPrimitives } from "radix-ui";
import { cn } from "~/utils.js";
import { Radio } from "./Radio.js";
import type { RadioItemParams } from "../domains/index.js";
import type { RadioItemFormatted } from "../domains/index.js";
import { useRadioGroup } from "./useRadioGroup.js";

/**
 * Radio Group Root
 */
const RadioGroupRoot = ({
    className,
    orientation,
    ...props
}: RadioGroupPrimitives.RadioGroupProps) => {
    return (
        <RadioGroupPrimitives.Root
            orientation={orientation}
            className={cn(
                orientation === "horizontal"
                    ? "flex flex-row flex-wrap gap-x-lg gap-y-sm-extra py-xs-plus"
                    : "grid gap-sm-extra py-xs-plus",
                className
            )}
            {...props}
        />
    );
};

/**
 * Radio Group Renderer
 */
interface RadioGroupPrimitiveProps extends Omit<
    RadioGroupPrimitives.RadioGroupProps,
    "defaultValue" | "onChange" | "onValueChange" | "value"
> {
    items: RadioItemParams[];
    /**
     * Callback triggered when the selected value changes.
     */
    onChange?: (value: string) => void;
    /**
     * Optional selected item.
     */
    value?: string;
}

interface RadioGroupVm {
    items: RadioItemFormatted[];
}

interface RadioGroupRendererProps extends Omit<RadioGroupPrimitiveProps, "onChange"> {
    items: RadioItemFormatted[];
    changeValue: (value: string) => void;
}

const RadioGroupRenderer = ({
    items,
    changeValue,
    value,
    disabled,
    orientation,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy
}: RadioGroupRendererProps) => {
    return (
        <RadioGroupRoot
            value={value ?? ""}
            onValueChange={value => changeValue(value)}
            disabled={disabled}
            orientation={orientation}
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
        >
            {items.map(item => (
                <Radio
                    id={item.id}
                    value={item.value}
                    key={item.id}
                    label={item.label}
                    disabled={item.disabled}
                    description={item.description}
                />
            ))}
        </RadioGroupRoot>
    );
};

/**
 * Radio Group Primitive
 */
const RadioGroupPrimitive = (props: RadioGroupPrimitiveProps) => {
    const { vm, changeValue } = useRadioGroup(props);
    return <RadioGroupRenderer {...props} items={vm.items} changeValue={changeValue} />;
};

/**
 * @deprecated
 * This component is retained in @webiny/admin-ui and used in  @webiny/ui solely as a compatibility layer.
 * It is marked as deprecated because nesting `Radio` components inside `RadioGroup` is no longer the recommended approach.
 * Instead, we now pass an array of `RadioItemDto` directly to `RadioGroup` for better maintainability.
 */
const DeprecatedRadioGroup = RadioGroupRoot;

export {
    RadioGroupPrimitive,
    RadioGroupRenderer,
    DeprecatedRadioGroup,
    type RadioGroupPrimitiveProps,
    type RadioGroupVm
};
