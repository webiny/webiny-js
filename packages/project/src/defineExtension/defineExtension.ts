import type React from "react";
import {
    type DefineExtensionParams,
    type ExtensionReactComponentProps
} from "~/defineExtension/types.js";
import { type ExtensionDefinitionModel } from "./models/index.js";
import { createExtensionDefinition } from "./createExtensionDefinition.js";
import { createExtensionReactComponent } from "./createExtensionReactComponent.js";
import { type z } from "zod";

export type ExtensionComponent<TParamsSchema extends z.ZodTypeAny> = React.FC<
    ExtensionReactComponentProps<TParamsSchema>
> & {
    def: ExtensionDefinitionModel<TParamsSchema>;
    getDefinition: () => ExtensionDefinitionModel<TParamsSchema>;
};

export function defineExtension<TParamsSchema extends z.ZodTypeAny = z.ZodTypeAny>(
    extensionParams: DefineExtensionParams<TParamsSchema>
): ExtensionComponent<TParamsSchema> {
    const definition = createExtensionDefinition(extensionParams);
    const ReactComponent = createExtensionReactComponent(extensionParams);

    // Attach properties to the React component
    const component = ReactComponent as ExtensionComponent<TParamsSchema>;
    component.def = definition;
    component.getDefinition = () => definition;

    return component;
}
