import * as React from "react";
import { useMemo } from "react";
import { ToggleGroup as ToggleGroupPrimitives } from "radix-ui";
import { cn } from "~/utils.js";
import { cva } from "~/utils.js";
import { makeDecoratable } from "~/utils.js";
import { type VariantProps } from "~/utils.js";
import { Tooltip } from "~/Tooltip/index.js";
import { useToggleGroup } from "./useToggleGroup.js";
import type { ToggleGroupItemFormatted } from "../domains/index.js";
import type { ToggleGroupItemParams } from "../domains/index.js";

/**
 * Toggle Group Item
 */

const toggleGroupItemVariants = cva(
    [
        "border-sm inline-flex items-center justify-center gap-xs whitespace-nowrap font-sans cursor-pointer transition-colors rounded-sm",
        "focus-visible:outline-none focus-visible:border-accent-default focus-visible:ring-lg focus-visible:ring-primary-dimmed",
        "disabled:pointer-events-none disabled:opacity-50"
    ],
    {
        variants: {
            variant: {
                primary: [
                    "border-transparent bg-neutral-dimmed text-neutral-strong fill-neutral-strong",
                    "hover:bg-neutral-muted",
                    "data-[state=on]:bg-neutral-xstrong data-[state=on]:text-neutral-light data-[state=on]:fill-neutral-light"
                ],
                outline: [
                    "border-neutral-dimmed-darker bg-neutral-base text-neutral-strong fill-neutral-strong",
                    "hover:bg-neutral-light",
                    "data-[state=on]:bg-neutral-dimmed"
                ],
                ghost: [
                    "border-transparent bg-transparent text-neutral-strong fill-neutral-strong",
                    "hover:bg-neutral-dark/5",
                    "data-[state=on]:bg-neutral-dark/5 data-[state=on]:fill-neutral-xstrong"
                ],
                "ghost-negative": [
                    "border-transparent bg-transparent text-neutral-light fill-neutral-light",
                    "hover:bg-neutral-base/20",
                    "data-[state=on]:bg-neutral-base/30"
                ]
            },
            size: {
                sm: [
                    "text-sm [&>svg]:size-md",
                    "py-[calc(var(--padding-xs)-(var(--border-width-sm)))] px-[calc(var(--padding-sm)-(var(--border-width-sm)))]"
                ],
                md: [
                    "text-md [&>svg]:size-md",
                    "py-[calc(var(--padding-xs-plus)-(var(--border-width-sm)))] px-[calc(var(--padding-sm-extra)-(var(--border-width-sm)))]"
                ]
            },
            contentLayout: {
                text: "",
                icon: ""
            }
        },
        compoundVariants: [
            {
                size: "sm",
                contentLayout: "icon",
                className: "p-[calc(var(--padding-xs)-(var(--border-width-sm)))]"
            },
            {
                size: "md",
                contentLayout: "icon",
                className: "p-[calc(var(--padding-sm)-(var(--border-width-sm)))]"
            }
        ],
        defaultVariants: {
            variant: "primary",
            size: "md"
        }
    }
);

/**
 * Toggle Group Container
 */

const toggleGroupVariants = cva("inline-flex items-center", {
    variants: {
        bordered: {
            // Same border as outlined buttons (e.g. tertiary), so a toggle group sits evenly next to them.
            true: "rounded-md border-sm border-neutral-muted p-[calc(var(--padding-xs)-(var(--border-width-sm)))]",
            false: ""
        },
        variant: {
            primary: "gap-xs",
            outline: "gap-xs",
            ghost: "",
            "ghost-negative": ""
        }
    },
    defaultVariants: {
        bordered: false,
        variant: "primary"
    }
});

type ToggleGroupVariant = VariantProps<typeof toggleGroupItemVariants>["variant"];
type ToggleGroupSize = VariantProps<typeof toggleGroupItemVariants>["size"];

type ToggleGroupSingleProps = {
    type?: "single";
    value?: string;
    onChange?: (value: string) => void;
};

type ToggleGroupMultipleProps = {
    type: "multiple";
    value?: string[];
    onChange?: (value: string[]) => void;
};

type ToggleGroupPrimitiveBaseProps = {
    items: ToggleGroupItemParams[];
    variant?: ToggleGroupVariant;
    size?: ToggleGroupSize;
    bordered?: boolean;
    disabled?: boolean;
    className?: string;
    /** The id of the label that names the group. */
    "aria-labelledby"?: string;
};

type ToggleGroupPrimitiveProps = ToggleGroupPrimitiveBaseProps &
    (ToggleGroupSingleProps | ToggleGroupMultipleProps);

type ToggleGroupVm = {
    items: ToggleGroupItemFormatted[];
};

/**
 * Toggle Group Renderer
 */

type ToggleGroupRendererProps = ToggleGroupPrimitiveProps & {
    items: ToggleGroupItemFormatted[];
    changeValue: (value: string | string[]) => void;
};

const ToggleGroupRenderer = ({
    items,
    changeValue,
    value,
    type = "single",
    variant = "primary",
    size = "md",
    bordered = false,
    disabled,
    className,
    "aria-labelledby": labelledBy
}: ToggleGroupRendererProps) => {
    const containerClass = cn(toggleGroupVariants({ bordered, variant }), className);

    const radixProps = useMemo(() => {
        if (type === "multiple") {
            return {
                type: "multiple" as const,
                value: (value as string[] | undefined) ?? [],
                onValueChange: changeValue as (value: string[]) => void
            };
        }
        return {
            type: "single" as const,
            value: (value as string | undefined) ?? "",
            onValueChange: changeValue as (value: string) => void
        };
    }, [type, value, changeValue]);

    return (
        <ToggleGroupPrimitives.Root
            {...radixProps}
            aria-labelledby={labelledBy}
            disabled={disabled}
            className={containerClass}
        >
            {items.map(item => {
                const contentLayout = !item.label && item.icon ? "icon" : "text";
                const trigger = (
                    <ToggleGroupPrimitives.Item
                        value={item.value}
                        disabled={item.disabled}
                        className={cn(toggleGroupItemVariants({ variant, size, contentLayout }))}
                    >
                        {item.iconPosition !== "end" && item.icon}
                        {item.label}
                        {item.iconPosition === "end" && item.icon}
                    </ToggleGroupPrimitives.Item>
                );
                if (item.tooltip) {
                    return (
                        <Tooltip
                            key={item.id}
                            content={item.tooltip}
                            side="bottom"
                            trigger={trigger}
                        />
                    );
                }
                return <React.Fragment key={item.id}>{trigger}</React.Fragment>;
            })}
        </ToggleGroupPrimitives.Root>
    );
};

/**
 * Toggle Group Primitive
 */

const DecoratableToggleGroupPrimitive = (props: ToggleGroupPrimitiveProps) => {
    const { vm, changeValue } = useToggleGroup(props);
    return <ToggleGroupRenderer {...props} items={vm.items} changeValue={changeValue} />;
};

const ToggleGroupPrimitive = makeDecoratable(
    "ToggleGroupPrimitive",
    DecoratableToggleGroupPrimitive
);

export {
    ToggleGroupPrimitive,
    type ToggleGroupPrimitiveProps,
    type ToggleGroupVm,
    type ToggleGroupVariant,
    type ToggleGroupSize
};
