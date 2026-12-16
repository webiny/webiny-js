import type React from "react";
import {
    type DefineExtensionParams,
    type ExtensionParamsSchemaFunction,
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

/*
 * One overload per way of giving `paramsSchema`, so `render` is typed for each (see
 * `ExtensionRenderProps`). The schema function one comes first: a static schema doesn't match it, so
 * TypeScript moves on to the next before it types any callback.
 */
export function defineExtension<TParamsSchema extends z.ZodTypeAny>(
    extensionParams: DefineExtensionParams<
        TParamsSchema,
        ExtensionParamsSchemaFunction<TParamsSchema>
    > & {
        paramsSchema: ExtensionParamsSchemaFunction<TParamsSchema>;
    }
): ExtensionComponent<TParamsSchema>;
export function defineExtension<TParamsSchema extends z.ZodTypeAny = z.ZodTypeAny>(
    extensionParams: DefineExtensionParams<TParamsSchema, TParamsSchema>
): ExtensionComponent<TParamsSchema>;
export function defineExtension<TParamsSchema extends z.ZodTypeAny>(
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
