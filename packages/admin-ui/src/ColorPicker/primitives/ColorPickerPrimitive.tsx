import React from "react";
import { SketchPicker } from "react-color";
import { useColorPicker } from "./useColorPicker.js";
import { ColorPickerPresets } from "./ColorPickerPresets.js";
import type { ColorPickerPreset } from "./presenters/index.js";
import { type InputPrimitiveProps } from "~/Input/index.js";
import { inputVariants } from "~/Input/index.js";
import { PopoverPrimitive } from "~/Popover/index.js";
import { type PopoverPrimitiveContentProps } from "~/Popover/index.js";
import { cn } from "~/utils.js";
import { cva } from "~/utils.js";
import { makeDecoratable } from "~/utils.js";

const colorPickerVariants = cva("cursor-pointer", {
    variants: {
        size: {
            md: ["size-8", "p-[calc(var(--padding-xs-plus)-(var(--border-width-sm)))] "],
            lg: ["size-10", "p-[calc(var(--padding-sm-plus)-(var(--border-width-sm)))]"],
            xl: ["size-14", "p-[calc(var(--padding-md)-(var(--border-width-sm)))]"]
        },
        disabled: {
            true: "pointer-events-none"
        }
    },
    defaultVariants: {
        size: "lg"
    }
});

interface ColorPickerPrimitiveProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "onChange"> {
    /**
     * Callback triggered when the open state changes.
     */
    onOpenChange?: (open: boolean) => void;
    /**
     * Callback triggered when the value changes.
     */
    onChange?: (value: string) => void;
    /**
     * Callback triggered when the color selection is complete.
     * This is called after the user has finished selecting a color.
     */
    onChangeComplete?: (value: string) => void;
    /**
     * Optional selected value.
     */
    value?: string;
    /**
     * If true, the color picker will be disabled.
     */
    disabled?: boolean;
    /**
     * Popover alignment.
     */
    align?: PopoverPrimitiveContentProps["align"];
    /**
     * Size of the input field.
     * Refer to `InputPrimitiveProps["size"]` for possible values.
     */
    size?: InputPrimitiveProps["size"];
    /**
     * Variant of the input field.
     * Refer to `InputPrimitiveProps["variant"]` for possible values.
     */
    variant?: InputPrimitiveProps["variant"];
    /**
     * Indicates if the input field is invalid.
     * Refer to `InputPrimitiveProps["invalid"]` for possible values.
     */
    invalid?: InputPrimitiveProps["invalid"];
    /**
     * Named colours shown as swatches above the free picker, such as a theme's colours.
     * Picking one emits its `value` exactly as given, so a `var(--...)` reference stays a reference.
     */
    presets?: ColorPickerPreset[];
}

const DecoratableColorPickerPrimitive = ({
    "aria-labelledby": labelledBy,
    align,
    disabled,
    invalid,
    size,
    variant,
    value,
    onOpenChange,
    onChange,
    onChangeComplete,
    presets,
    ...props
}: ColorPickerPrimitiveProps) => {
    const { vm, setColor, commitColor, selectPreset, setOpen } = useColorPicker({
        value,
        presets,
        onOpenChange,
        onChange,
        onChangeComplete
    });

    return (
        <div {...props}>
            <PopoverPrimitive open={vm.open} onOpenChange={setOpen}>
                <PopoverPrimitive.Trigger asChild>
                    {/* Named by the field's label — the swatch is the control, not the wrapper. */}
                    <div
                        role={"button"}
                        aria-labelledby={labelledBy}
                        data-disabled={disabled}
                        className={cn(
                            inputVariants({
                                size,
                                variant,
                                invalid
                            }),
                            colorPickerVariants({ size, disabled })
                        )}
                    >
                        <div
                            className={"rounded-xs size-full"}
                            style={{ backgroundColor: vm.value }}
                        />
                    </div>
                </PopoverPrimitive.Trigger>
                <PopoverPrimitive.Content align={align} onEscapeKeyDown={() => setOpen(false)}>
                    <ColorPickerPresets presets={vm.presets} onSelect={selectPreset} />
                    <SketchPicker
                        color={vm.value}
                        onChange={setColor}
                        onChangeComplete={commitColor}
                    />
                </PopoverPrimitive.Content>
            </PopoverPrimitive>
        </div>
    );
};

const ColorPickerPrimitive = makeDecoratable(
    "ColorPickerPrimitive",
    DecoratableColorPickerPrimitive
);

export { ColorPickerPrimitive, type ColorPickerPrimitiveProps, type ColorPickerPreset };
