import React, { useEffect } from "react";
import { useRef } from "react";
import type { InputPrimitiveProps } from "~/Input/index.js";
import { inputVariants } from "~/Input/index.js";
import { PopoverPrimitive } from "~/Popover/index.js";
import { cn } from "~/utils.js";
import { cva } from "~/utils.js";
import { type VariantProps } from "~/utils.js";
import { IconPickerGrid } from "./components/index.js";
import { IconPickerInput } from "./components/index.js";
import { IconPickerTrigger } from "./components/index.js";
import type { IconPickerIconDto } from "../domains/index.js";
import { useIconPicker } from "./useIconPicker.js";

const iconPickerVariants = cva("cursor-pointer text-neutral-strong", {
    variants: {
        size: {
            md: "w-16",
            lg: "w-16",
            xl: "w-20"
        },
        disabled: {
            true: "pointer-events-none"
        }
    },
    defaultVariants: {
        size: "lg"
    }
});

interface IconPickerPrimitiveProps extends VariantProps<typeof iconPickerVariants> {
    /** The trigger's id — what a `<label htmlFor>` points at. */
    id?: string;
    /**
     * Indicates if the field is disabled.
     */
    disabled?: boolean;
    /**
     * Callback triggered when the value changes.
     */
    onChange?: (value: string) => void;
    /**
     * List of icons to be displayed in the icon picker.
     */
    icons: IconPickerIconDto[];
    /**
     * Indicates if the input field is invalid.
     * Refer to `InputPrimitiveProps["invalid"]` for possible values.
     */
    invalid?: InputPrimitiveProps["invalid"];
    /**
     * Optional selected icon.
     */
    value?: string;
    /**
     * Variant of the input field.
     * Refer to `InputPrimitiveProps["variant"]` for possible values.
     */
    variant?: InputPrimitiveProps["variant"];
}

const IconPickerPrimitive = (props: IconPickerPrimitiveProps) => {
    const { vm, setListOpenState, searchIcon, setSelectedIcon } = useIconPicker(props);
    // TODO figure out a better way to type this ref, without using `as unknown as`
    const inputRef = useRef<HTMLInputElement>(null as unknown as HTMLInputElement);

    useEffect(() => {
        setTimeout(() => {
            if (vm.open && inputRef.current) {
                inputRef.current.focus();
            }
        }, 50);
    }, [vm.open]);

    return (
        <PopoverPrimitive open={vm.open} onOpenChange={setListOpenState}>
            <PopoverPrimitive.Trigger asChild>
                <button
                    id={props.id}
                    data-disabled={props.disabled}
                    className={cn(
                        inputVariants({
                            size: props.size,
                            variant: props.variant,
                            invalid: props.invalid
                        }),
                        iconPickerVariants({ size: props.size, disabled: props.disabled })
                    )}
                >
                    <IconPickerTrigger value={props.value} size={props.size} />
                </button>
            </PopoverPrimitive.Trigger>
            <PopoverPrimitive.Content align={"start"} className={"min-w-96"}>
                <IconPickerInput value={vm.searchQuery} onChange={searchIcon} inputRef={inputRef} />
                <IconPickerGrid
                    icons={vm.icons}
                    iconsLength={vm.iconsLength}
                    onIconSelect={setSelectedIcon}
                />
            </PopoverPrimitive.Content>
        </PopoverPrimitive>
    );
};

export { IconPickerPrimitive, type IconPickerPrimitiveProps };
