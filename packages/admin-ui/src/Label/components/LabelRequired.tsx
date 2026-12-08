import * as React from "react";
import { cn } from "~/utils.js";
import { cva } from "~/utils.js";
import { type VariantProps } from "~/utils.js";

const labelRequiredVariants = cva("text-destructive-primary", {
    variants: {
        disabled: {
            true: "text-destructive-muted"
        }
    }
});

type LabelRequiredProps = VariantProps<typeof labelRequiredVariants>;

const LabelRequired = ({ disabled }: LabelRequiredProps) => (
    <span className={cn(labelRequiredVariants({ disabled }))}>{"*"}</span>
);

export { LabelRequired, type LabelRequiredProps };
