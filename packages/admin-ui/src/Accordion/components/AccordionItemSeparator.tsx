import * as React from "react";
import { makeDecoratable } from "~/utils.js";
import { Separator } from "~/Separator/index.js";
import { type SeparatorProps } from "~/Separator/index.js";

type AccordionItemSeparatorProps = SeparatorProps;

const AccordionItemSeparatorBase = (props: AccordionItemSeparatorProps) => {
    return (
        <Separator
            orientation={"vertical"}
            className={"h-lg mx-xs-plus"}
            variant={"muted"}
            {...props}
        />
    );
};

export const AccordionItemSeparator = makeDecoratable(
    "AccordionItemSeparator",
    AccordionItemSeparatorBase
);
