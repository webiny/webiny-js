import * as React from "react";
import { ReactComponent as Close } from "@webiny/icons/close.svg";
import { Select as SelectPrimitives } from "radix-ui";
import { type VariantProps } from "~/utils.js";
import { useSelect } from "./useSelect.js";
import type { SelectOptionDto, SelectOptionFormatted } from "../domains/index.js";
import { IconButton } from "~/Button/index.js";
import { Icon } from "~/Icon/index.js";
import type { selectTriggerVariants } from "./components/index.js";
import {
    SelectContent,
    SelectItem,
    SelectLabel,
    SelectSeparator,
    SelectTrigger
} from "./components/index.js";

const SelectRoot = SelectPrimitives.Root;

const SelectGroup = SelectPrimitives.Group;

const SelectValue = SelectPrimitives.Value;

/**
 * Trigger
 */
type SelectTriggerVm = {
    placeholder: string;
    hasValue: boolean;
    displayResetAction: boolean;
    /** Icon of the selected option; the trigger shows it unless the caller passes `startIcon`. */
    selectedIcon?: React.ReactElement;
};

type SelectTriggerProps = SelectPrimitives.SelectValueProps &
    SelectTriggerVm & {
        size: VariantProps<typeof selectTriggerVariants>["size"];
        variant: VariantProps<typeof selectTriggerVariants>["variant"];
        width?: VariantProps<typeof selectTriggerVariants>["width"];
        invalid: VariantProps<typeof selectTriggerVariants>["invalid"];
        startIcon?: React.ReactElement;
        endIcon?: React.ReactElement;
        onValueReset: () => void;
        disabled?: boolean;
        /** Lands on the trigger — the `combobox` a label names — not on the value inside it. */
        id?: string;
    };

const Trigger = ({
    id,
    hasValue,
    size,
    variant,
    width,
    startIcon,
    endIcon,
    selectedIcon,
    invalid,
    onValueReset,
    disabled,
    displayResetAction,
    ...props
}: SelectTriggerProps) => {
    const resetButton = React.useMemo(() => {
        // The reset icon renders as a span, which `disabled` doesn't stop from clearing the value.
        if (!hasValue || !displayResetAction || disabled) {
            return undefined;
        }

        return (
            <IconButton
                onPointerDown={event => {
                    event.stopPropagation();
                    onValueReset();
                }}
                icon={
                    <span>
                        <Icon
                            icon={<Close />}
                            label={"Reset"}
                            color={variant === "ghost-negative" ? "neutral-negative" : "inherit"}
                        />
                    </span>
                }
                size={"xs"}
                variant={variant === "ghost-negative" ? "ghost-negative" : "secondary"}
                disabled={disabled}
                asChild
            />
        );
    }, [hasValue, onValueReset, disabled, displayResetAction, variant]);

    return (
        <SelectTrigger
            id={id}
            size={size}
            variant={variant}
            width={width}
            invalid={invalid}
            startIcon={startIcon ?? selectedIcon}
            endIcon={endIcon}
            resetButton={resetButton}
        >
            <div className={"flex-1 text-left truncate"}>
                <SelectValue {...props} />
            </div>
        </SelectTrigger>
    );
};

/**
 * SelectOptions
 */
type SelectOptionsVm = {
    options: SelectOptionFormatted[];
};

type SelectOptionsProps = SelectOptionsVm;

const SelectOptions = (props: SelectOptionsProps) => {
    const renderOptions = React.useCallback((items: SelectOptionFormatted[]) => {
        return items.map((item, index) => {
            const elements = [];

            if (item.options.length > 0) {
                // Render as a group if there are nested options
                elements.push(
                    <SelectGroup key={`group-${index}`}>
                        <SelectLabel>{item.label}</SelectLabel>
                        {renderOptions(item.options)}
                    </SelectGroup>
                );
            }

            if (item.value) {
                // Render as a select item if there are no nested options
                elements.push(
                    <SelectItem
                        key={`item-${item.value}`}
                        value={item.value}
                        disabled={item.disabled}
                        icon={item.icon}
                    >
                        {item.label}
                    </SelectItem>
                );
            }

            // Conditionally render the separator if hasSeparator is true
            if (item.separator) {
                elements.push(<SelectSeparator key={`separator-${item.value ?? index}`} />);
            }

            return elements;
        });
    }, []);

    return <SelectContent>{renderOptions(props.options)}</SelectContent>;
};

/**
 * SelectRenderer
 */
export type SelectRootVm = {
    value: string;
};

type SelectRootProps = Omit<SelectPrimitives.SelectProps, "onValueChange">;

type SelectRendererProps = {
    selectRootProps: SelectRootProps;
    selectTriggerProps: Omit<SelectTriggerProps, "onValueReset">;
    selectOptionsProps: SelectOptionsProps;
    onValueChange: (value: string) => void;
    onValueReset: () => void;
};

const SelectPrimitiveRenderer = ({
    selectRootProps,
    selectTriggerProps,
    selectOptionsProps,
    onValueChange,
    onValueReset
}: SelectRendererProps) => {
    return (
        <SelectRoot {...selectRootProps} onValueChange={onValueChange}>
            <Trigger {...selectTriggerProps} onValueReset={onValueReset} />
            <SelectOptions {...selectOptionsProps} />
        </SelectRoot>
    );
};

/**
 * Select
 */
type SelectOption = SelectOptionDto | string;

interface SelectPrimitiveProps {
    /**
     * Whether to display the reset action button.
     */
    displayResetAction?: boolean;
    /**
     * The trigger's id — what a `<label htmlFor>` points at.
     */
    id?: string;
    /**
     * Indicates if the field is disabled.
     */
    disabled?: boolean;
    /**
     * Icon to display at the end of the select trigger.
     */
    endIcon?: React.ReactElement;
    /**
     * Whether the select input is invalid.
     */
    invalid?: VariantProps<typeof selectTriggerVariants>["invalid"];
    /**
     * Callback function called when the value changes.
     */
    onChange?: (value: string) => void;
    /**
     * Callback function called when the open state changes.
     */
    onOpenChange?: (open: boolean) => void;
    /**
     * Callback function called when the value is reset.
     */
    onValueReset?: () => void;
    /**
     * Array of options to display in the select dropdown.
     */
    options?: SelectOption[];
    /**
     * Placeholder text to display when no value is selected.
     */
    placeholder?: string;
    /**
     * Size variant of the select trigger.
     */
    size?: VariantProps<typeof selectTriggerVariants>["size"];
    /**
     * Icon to display at the start of the select trigger.
     */
    startIcon?: React.ReactElement;
    /**
     * The value of the select input.
     */
    value?: string;
    /**
     * Style variant of the select trigger.
     */
    variant?: VariantProps<typeof selectTriggerVariants>["variant"];
    /**
     * `full` (default) fills the container; `auto` sizes the trigger to its content, for a select
     * that sits inline next to other elements (a toolbar switcher).
     */
    width?: VariantProps<typeof selectTriggerVariants>["width"];
}

const SelectPrimitive = (props: SelectPrimitiveProps) => {
    const { vm, changeValue, resetValue } = useSelect(props);
    const { id, size, variant, width, startIcon, endIcon, invalid, disabled, ...selectRootProps } =
        props;

    return (
        <SelectPrimitiveRenderer
            selectRootProps={{ ...selectRootProps, ...vm.selectRoot, disabled }}
            selectTriggerProps={{
                ...vm.selectTrigger,
                id,
                size,
                variant,
                width,
                startIcon,
                endIcon,
                invalid,
                disabled
            }}
            selectOptionsProps={vm.selectOptions}
            onValueChange={changeValue}
            onValueReset={resetValue}
        />
    );
};

export {
    SelectPrimitive,
    type SelectPrimitiveProps,
    type SelectOptionsVm,
    type SelectTriggerVm,
    type SelectOption
};
