import React from "react";
import { Separator } from "@webiny/admin-ui";

export type ReviewBarFrameProps = React.HTMLAttributes<HTMLDivElement>;

export const ReviewBarFrame = (props: ReviewBarFrameProps) => {
    const { children, ...rest } = props;

    return (
        <>
            <div {...rest} className={"w-full bg-neutral-base"}>
                {children}
            </div>
            <Separator />
        </>
    );
};
