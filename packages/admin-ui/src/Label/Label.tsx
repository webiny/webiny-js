import React from "react";
import { Label as LabelPrimitive } from "radix-ui";
import { cn } from "~/utils.js";
import { makeDecoratable } from "~/utils.js";
import { cva } from "~/utils.js";
import { type VariantProps } from "~/utils.js";
import { LabelDescription } from "./components/index.js";
import { LabelHint } from "./components/index.js";
import { LabelRequired } from "./components/index.js";
import { LabelValue } from "./components/index.js";
import { useAdminUi } from "~/AdminUiProvider/index.js";

const labelVariants = cva(
    [
        "inline-flex items-center justify-between w-full text-sm",
        "text-neutral-primary whitespace-nowrap",
        "peer-disabled:text-neutral-disabled peer-disabled:cursor-not-allowed"
    ],
    {
        variants: {
            weight: {
                strong: "font-semibold",
                light: "font-regular"
            },
            disabled: {
                true: "text-neutral-disabled cursor-not-allowed"
            },
            invalid: {
                true: "webiny_label-invalid"
            }
        },
        defaultVariants: {
            weight: "strong"
        }
    }
);

interface LabelProps
    extends
        Omit<React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>, "children">,
        VariantProps<typeof labelVariants> {
    text: React.ReactNode;
    value?: React.ReactNode;
    description?: React.ReactNode;
    hint?: React.ReactNode;
    required?: boolean;
    disabled?: boolean;
}

const LabelBase = ({
    className,
    disabled,
    description,
    hint,
    required,
    value,
    text,
    weight,
    invalid,
    ...props
}: LabelProps) => {
    const { compileMarkdown } = useAdminUi();

    if (!text) {
        return null;
    }

    return (
        <LabelPrimitive.Root
            className={cn(labelVariants({ weight, disabled, invalid }), className)}
            {...props}
        >
            <span>
                <span className={"flex items-center gap-xxs"}>
                    <span className={"webiny_label-text"}>{text}</span>
                    {description && (
                        <LabelDescription
                            content={compileMarkdown(description)}
                            disabled={disabled}
                        />
                    )}
                    {hint && <LabelHint content={compileMarkdown(hint)} />}
                    {required && <LabelRequired disabled={disabled} />}
                </span>
            </span>
            {value && <LabelValue value={value} weight={weight} disabled={disabled} />}
        </LabelPrimitive.Root>
    );
};

const Label = makeDecoratable("Label", LabelBase);

export { Label, type LabelProps };
