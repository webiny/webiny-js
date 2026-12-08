import { PopoverAnchor } from "./components/index.js";
import { PopoverArrow } from "./components/index.js";
import { PopoverContent } from "./components/index.js";
import { PopoverClose } from "./components/index.js";
import { PopoverRoot } from "./components/index.js";
import { PopoverTrigger } from "./components/index.js";
import { type PopoverAnchorProps as PopoverPrimitiveAnchorProps } from "./components/index.js";
import { type PopoverArrowProps as PopoverPrimitiveArrowProps } from "./components/index.js";
import { type PopoverCloseProps as PopoverPrimitiveCloseProps } from "./components/index.js";
import { type PopoverContentProps as PopoverPrimitiveContentProps } from "./components/index.js";
import { type PopoverRootProps as PopoverPrimitiveProps } from "./components/index.js";
import { type PopoverTriggerProps as PopoverPrimitiveTriggerProps } from "./components/index.js";
import { withStaticProps } from "~/utils.js";

const PopoverPrimitive = withStaticProps(PopoverRoot, {
    Anchor: PopoverAnchor,
    Arrow: PopoverArrow,
    Close: PopoverClose,
    Content: PopoverContent,
    Trigger: PopoverTrigger
});

export {
    PopoverPrimitive,
    type PopoverPrimitiveProps,
    type PopoverPrimitiveAnchorProps,
    type PopoverPrimitiveArrowProps,
    type PopoverPrimitiveCloseProps,
    type PopoverPrimitiveContentProps,
    type PopoverPrimitiveTriggerProps
};
