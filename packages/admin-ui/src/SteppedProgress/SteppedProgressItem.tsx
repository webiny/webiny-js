import React from "react";
import { cn } from "~/utils.js";
import { makeDecoratable } from "~/utils.js";
import { type ProgressItemFormatted } from "./domains/index.js";
import { SteppedProgressIcon } from "./components/index.js";
import { SteppedProgressIndicator } from "./components/index.js";
import { SteppedProgressLabel } from "./components/index.js";

type SteppedProgressItemProps = React.HTMLAttributes<HTMLDivElement> & ProgressItemFormatted;

const DecoratableSteppedProgressItem = ({
    label,
    state,
    errored,
    disabled,
    className,
    ...props
}: SteppedProgressItemProps) => {
    return (
        <div
            {...props}
            className={cn("flex justify-start items-center gap-sm-extra py-sm", className)}
        >
            <SteppedProgressIndicator state={state} errored={errored} disabled={disabled}>
                <SteppedProgressIcon state={state} errored={errored} disabled={disabled} />
            </SteppedProgressIndicator>
            <SteppedProgressLabel state={state} disabled={disabled} label={label} />
        </div>
    );
};

const SteppedProgressItem = makeDecoratable("SteppedProgressItem", DecoratableSteppedProgressItem);

export { SteppedProgressItem, type SteppedProgressItemProps };
