import * as React from "react";
import { cva } from "~/utils.js";
import { cn } from "~/utils.js";
import { makeDecoratable } from "~/utils.js";
import { withStaticProps } from "~/utils.js";
import { AccordionTrigger } from "./AccordionTrigger.js";
import { AccordionContent } from "./AccordionContent.js";
import { AccordionItemIcon } from "./AccordionItemIcon.js";
import { AccordionItemAction } from "./AccordionItemAction.js";
import { AccordionRoot } from "~/Accordion/components/AccordionRoot.js";
import { type AccordionRootProps } from "~/Accordion/components/AccordionRoot.js";
import { useAccordionBackground } from "~/Accordion/components/AccordionBackgroundProvider.js";
import { AccordionItemPropsProvider } from "./AccordionItemPropsProvider.js";
import { useAccordionItemProps } from "./AccordionItemPropsProvider.js";
import { useAccordionProps } from "../Accordion.js";

interface AccordionItemProps extends Omit<AccordionRootProps, "title"> {
    title: React.ReactNode;
    subtitle?: React.ReactNode;
    description?: React.ReactNode;
    colorMark?: string;
    icon?: React.ReactNode;
    handle?: React.ReactNode;
    interactive?: boolean;
    locked?: boolean;
    draggable?: boolean;
    dragHandleRef?: (element: HTMLElement | null) => void;
    actions?: React.ReactNode;
    children: React.ReactNode;
}

const accordionItemVariants = cva("", {
    variants: {
        locked: {
            true: "pointer-events-none"
        },
        background: {
            base: "bg-neutral-base",
            light: "bg-neutral-light",
            transparent: "bg-transparent"
        },
        variant: {
            underline: "border-b-sm border-b-neutral-dimmed",
            container: "rounded-lg"
        },
        border: {
            none: "",
            accent: ""
        }
    },
    compoundVariants: [
        {
            variant: "container",
            border: "accent",
            className: "border-md border-neutral-dimmed-darker rounded-lg"
        }
    ],
    defaultVariants: {
        variant: "underline"
    }
});

const AccordionItemBase = (props: AccordionItemProps) => {
    const providedProps = useAccordionItemProps();
    const mergedProps = { ...providedProps, ...props };
    const accordionProps = useAccordionProps();
    const background = useAccordionBackground("light");

    const { className, defaultOpen, disabled, onOpenChange, open, children, locked } = mergedProps;

    return (
        <AccordionRoot
            className={cn(
                "group-item data-[state=open]:rounded-bl-lg data-[state=open]:rounded-br-lg",
                "group-[.accordion-variant-container]/accordion:rounded-lg",
                "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",

                // Designer had a hover effect that was basically an overlay over the original
                // bg color. We achieve that with a pseudo element. Dirty but it works well.
                "relative",
                "before:absolute before:inset-0 before:pointer-events-none before:rounded-[inherit]",
                "before:bg-neutral-dark/0 before:transition-colors",
                "hover:before:bg-neutral-dark/2",

                // These are useful for nested accordions.
                background === "base" && "has-[.group-item:hover]:bg-neutral-base",
                background === "light" && "has-[.group-item:hover]:bg-neutral-light",
                background === "transparent" && "has-[.group-item:hover]:bg-transparent",
                accordionItemVariants({
                    locked,
                    background,
                    variant: accordionProps.variant,
                    border: accordionProps.border
                }),
                className
            )}
            defaultOpen={defaultOpen}
            disabled={disabled}
            onOpenChange={onOpenChange}
            open={open}
        >
            <AccordionItemPropsProvider props={mergedProps}>
                <AccordionTrigger />
                <AccordionContent>{children}</AccordionContent>
            </AccordionItemPropsProvider>
        </AccordionRoot>
    );
};

const DecoratableAccordionItem = makeDecoratable("AccordionItem", AccordionItemBase);

const AccordionItem = withStaticProps(DecoratableAccordionItem, {
    Icon: AccordionItemIcon,
    Action: AccordionItemAction
});

export { AccordionItem, type AccordionItemProps, useAccordionItemProps };
