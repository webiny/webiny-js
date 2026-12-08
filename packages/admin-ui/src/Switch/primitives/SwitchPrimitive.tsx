import * as React from "react";
import { Switch as SwitchPrimitives } from "radix-ui";
import { cn } from "~/utils.js";
import { cva } from "~/utils.js";
import { makeDecoratable } from "~/utils.js";
import { type VariantProps } from "~/utils.js";
import { Label } from "~/Label/index.js";
import { useSwitch } from "./useSwitch.js";
import type { SwitchItemDto } from "../domains/index.js";
import type { SwitchItemFormatted } from "../domains/index.js";

/**
 * Switch Renderer
 */

const switchVariants = cva("inline-flex items-start space-x-sm", {
    variants: {
        labelPosition: {
            start: "",
            end: "flex-row-reverse space-x-sm-extra space-x-reverse"
        }
    },
    defaultVariants: {
        labelPosition: "start"
    }
});

const switchRootVariants = cva(
    [
        "peer inline-flex h-md w-[26px] shrink-0 cursor-pointer items-center rounded-xxl border-sm transition-colors",
        "border-transparent data-[state=unchecked]:bg-neutral-strong",
        "focus-visible:outline-none focus-visible:border-success focus-visible:ring-lg"
    ],
    {
        variants: {
            variant: {
                default: "data-[state=checked]:bg-secondary focus-visible:ring-primary-dimmed",
                branded: "data-[state=checked]:bg-primary focus-visible:ring-primary-dimmed"
            }
        },
        defaultVariants: {
            variant: "default"
        }
    }
);

type SwitchPrimitiveProps = Omit<
    SwitchPrimitives.SwitchProps,
    "defaultChecked" | "onCheckedChange" | "onChange"
> &
    VariantProps<typeof switchVariants> &
    VariantProps<typeof switchRootVariants> &
    SwitchItemDto & {
        onChange?: (checked: boolean) => void;
    };

type SwitchPrimitivVm = {
    item?: SwitchItemFormatted;
};

type SwitchRendererProps = Omit<SwitchPrimitiveProps, "onCheckedChange"> &
    NonNullable<SwitchPrimitivVm["item"]> & {
        changeChecked: (checked: boolean) => void;
        description?: React.ReactNode;
    };

const SwitchRenderer = ({
    id,
    label,
    changeChecked,
    description,
    className,
    labelPosition,
    variant,
    disabled,
    required,
    checked
}: SwitchRendererProps) => {
    return (
        <div className={cn(switchVariants({ labelPosition }), className)}>
            {label && (
                <Label
                    htmlFor={id}
                    text={label}
                    disabled={disabled}
                    required={required}
                    hint={description}
                    weight={"light"}
                    className={"text-md"}
                />
            )}
            <SwitchPrimitives.Root
                id={id}
                checked={checked}
                className={cn([
                    switchRootVariants({ variant }),
                    "disabled:cursor-not-allowed disabled:bg-neutral-muted disabled:data-[state=checked]:bg-neutral-muted",
                    // Nudges the switch down to line up with the inline label's text.
                    label && "mt-xxs"
                ])}
                disabled={disabled}
                onCheckedChange={changeChecked}
            >
                <SwitchPrimitives.Thumb
                    className={cn(
                        "pointer-events-none block h-sm-plus w-sm-plus rounded-xxl bg-neutral-base shadow-lg ring-0 transition-transform data-[state=checked]:translate-x-sm-extra data-[state=unchecked]:translate-x-xxs"
                    )}
                />
            </SwitchPrimitives.Root>
        </div>
    );
};

/**
 * Switch
 */
const DecoratableSwitchPrimitive = (props: SwitchPrimitiveProps) => {
    const { vm, changeChecked } = useSwitch(props);

    if (!vm.item) {
        return null;
    }

    return <SwitchRenderer {...props} {...vm.item} changeChecked={changeChecked} />;
};
const SwitchPrimitive = makeDecoratable("SwitchPrimitive", DecoratableSwitchPrimitive);

export { SwitchPrimitive, type SwitchPrimitiveProps, type SwitchPrimitivVm };
