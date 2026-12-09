import React from "react";
import { Separator } from "@webiny/admin-ui";

export type ReviewBarFrameProps = React.HTMLAttributes<HTMLDivElement>;

/*
 * The review bar's frame: a full-width white bar with a separator under it (UI-7).
 * The rest props land on the element that holds the content.
 */
export const ReviewBarFrame = (props: ReviewBarFrameProps) => {
    const { children, ...rest } = props;

    return (
        <>
            <div {...rest} className={"w-full bg-neutral-base px-md py-sm-extra"}>
                {children}
            </div>
            <Separator />
        </>
    );
};
