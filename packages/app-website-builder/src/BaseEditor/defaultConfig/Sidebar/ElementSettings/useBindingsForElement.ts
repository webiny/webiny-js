import { toJS } from "mobx";
import { BindingsProcessor } from "@webiny/website-builder-sdk";
import { useBreakpoint } from "~/BaseEditor/hooks/useBreakpoint.js";
import { useSelectFromDocument } from "~/BaseEditor/hooks/useSelectFromDocument.js";
import { useElementInputsAst } from "~/BaseEditor/hooks/useElementInputsAst.js";
import { InheritanceProcessor } from "@webiny/website-builder-sdk";

export const useBindingsForElement = (elementId: string) => {
    const { breakpoint, breakpointNames } = useBreakpoint();
    const inputsAst = useElementInputsAst(elementId);

    return useSelectFromDocument(
        document => {
            const bindings = toJS(document.bindings[elementId]) ?? {};

            // Merge element bindings.
            const bindingsProcessor = new BindingsProcessor(breakpointNames);
            const inheritanceProcessor = new InheritanceProcessor(breakpointNames, inputsAst);

            return {
                rawBindings: bindings,
                resolvedBindings: bindingsProcessor.getBindings(bindings, breakpoint.name),
                inheritanceMap: inheritanceProcessor.getInheritanceMap(bindings, breakpoint.name)
            };
        },
        [elementId, breakpoint.name, breakpointNames]
    );
};
