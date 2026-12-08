import React from "react";
import { AccessibleIcon } from "radix-ui";
import { cn } from "~/utils.js";
import { cva } from "~/utils.js";
import { makeDecoratable } from "~/utils.js";
import { type VariantProps } from "~/utils.js";

const iconVariants = cva("shrink-0", {
    variants: {
        size: {
            xs: "size-sm-extra",
            sm: "size-md",
            md: "size-md-plus",
            lg: "size-lg"
        },
        color: {
            inherit: "fill-inherit text-inherit",
            accent: "fill-accent-default text-accent-default",
            "neutral-light": "fill-neutral-strong text-neutral-strong",
            "neutral-strong": "fill-neutral-xstrong text-neutral-xstrong",
            "neutral-strong-transparent": "fill-neutral-xstrong/30 text-neutral-xstrong/30",
            "neutral-base": "fill-neutral-base text-neutral-base",
            "neutral-negative": "fill-neutral-base/50 text-neutral-base/50"
        }
    },
    defaultVariants: {
        size: "md",
        color: "inherit"
    }
});

interface IconProps
    extends
        Omit<React.HTMLAttributes<HTMLOrSVGElement>, "color">,
        VariantProps<typeof iconVariants> {
    label: string;
    icon: React.ReactNode;
}

const IconBase = (props: IconProps) => {
    const { label, icon, color, size, className, ...rest } = props;
    return (
        <AccessibleIcon.Root label={label}>
            {/* @ts-expect-error */}
            {React.cloneElement(icon, {
                ...rest,
                className: cn(iconVariants({ color, size }), className)
            })}
        </AccessibleIcon.Root>
    );
};

const Icon = makeDecoratable("Icon", IconBase);

/**
 * An icon element whose size a parent can set through `React.cloneElement`. React 19 types an
 * element's props as `unknown` unless they are given, so components that resize an icon take this.
 */
type IconElement = React.ReactElement<Partial<IconProps>>;

export { Icon, type IconProps, type IconElement };
