import React, { useMemo, useRef } from "react";
import { Await, Property, useIdGenerator } from "@webiny/react-properties";
import { type z } from "zod";
import { type DefineExtensionParams, type ExtensionReactComponentProps } from "./types.js";
import { ExtensionParamsParse, type ExtensionParamsResult } from "./models/ExtensionParamsParse.js";
import { EXTENSION_PARAMS_ERROR_KEY } from "./models/ExtensionParamsError.js";
import { useExtensionRenderContext } from "./ExtensionRenderContext.js";
import { assertHostingType } from "~/extensions/hosting/assertHostingType.js";
import { getExtensionImplementation } from "~/extensions/hosting/getExtensionImplementation.js";

/*
 * One property per param. A param that is `undefined` is left out: a `<Property>` without a value
 * would turn it into an empty object.
 */
const KeyValues = ({ values }: { values: Record<string, unknown> }) => {
    const getId = useIdGenerator("");
    return (
        <>
            {Object.entries(values).map(([key, value]) => {
                if (value === undefined) {
                    return null;
                }
                return <Property key={key} name={key} id={getId(key)} value={value} />;
            })}
        </>
    );
};

/** What the extension's property stores: the parsed params, or the params as written plus the error. */
const toStoredParams = (result: ExtensionParamsResult): Record<string, unknown> => {
    if (result.success) {
        return result.params;
    }
    return { ...result.params, [EXTENSION_PARAMS_ERROR_KEY]: result.error };
};

export function createExtensionReactComponent<TParamsSchema extends z.ZodTypeAny>(
    extensionParams: DefineExtensionParams<TParamsSchema>
) {
    type Props = ExtensionReactComponentProps<TParamsSchema>;

    const render = extensionParams.render as
        | ((props: Record<string, unknown>) => React.ReactNode)
        | undefined;

    /*
     * Parse first, then render. The extension's own property is written right away, where the
     * component is written, so `remove`, `before` and `after` find it in the order they always did.
     * Its params, and what `render` returns, wait for the parse through two `<Await>`s that share
     * it. An `<Await>` keeps its place in the order, so what they add lands where it's written.
     *
     * When the params don't parse, the property stores them as written plus the error, which
     * validation reports, and `render` isn't called. A removed extension is neither parsed nor
     * rendered.
     */
    const ExtensionProperty: React.FC<Props> = props => {
        const { name, remove, before, after } = props;

        const getId = useIdGenerator(extensionParams.type);
        const context = useExtensionRenderContext();

        // By passing undefined, we're letting RP generate a unique ID for us.
        const propertyId = useMemo(() => {
            if (extensionParams.multiple) {
                return name ? getId(name) : undefined;
            }

            return getId(extensionParams.type);
        }, [name, extensionParams.multiple, getId]);

        const propertyName = name || extensionParams.type;

        const placeAfter = after !== undefined ? getId(after) : undefined;
        const placeBefore = before !== undefined ? getId(before) : undefined;

        /*
         * A new parse only when the props change, value for value. Each gets its own `key`, so the
         * `<Await>`s are remounted for new props, and aren't when a parent merely re-renders.
         */
        const current = useRef<{ key: number; parse: ExtensionParamsParse } | null>(null);
        if (!remove && !current.current?.parse.isFor(props)) {
            const parse = ExtensionParamsParse.create({
                extensionType: extensionParams.type,
                paramsSchema: extensionParams.paramsSchema,
                props: props as Record<string, unknown>,
                context
            });
            current.current = { key: (current.current?.key ?? 0) + 1, parse };
        }

        const parsing = remove ? null : current.current;

        return (
            <>
                <Property
                    id={propertyId}
                    name={propertyName}
                    array={extensionParams.multiple}
                    remove={remove}
                    before={placeBefore}
                    after={placeAfter}
                >
                    {parsing && (
                        <Await key={parsing.key} fn={() => parsing.parse.result()}>
                            {result => <KeyValues values={toStoredParams(result)} />}
                        </Await>
                    )}
                </Property>
                {parsing && render && (
                    <Await key={parsing.key} fn={() => parsing.parse.result()}>
                        {result => (result.success ? render(result.renderProps) : null)}
                    </Await>
                )}
            </>
        );
    };

    const ExtensionReactComponent: React.FC<Props> = props => {
        assertHostingType(extensionParams.type, extensionParams.tags.hosting);

        /*
         * A hosting package may have registered its own component for this extension type. That
         * component is created by `defineExtension` too, so it finds itself here and renders as
         * usual.
         */
        const Implementation = getExtensionImplementation(extensionParams.type);
        if (Implementation && Implementation !== ExtensionReactComponent) {
            return <Implementation {...props} />;
        }

        return <ExtensionProperty {...props} />;
    };

    ExtensionReactComponent.displayName = `ExtensionReactComponent(${extensionParams.type})`;
    return ExtensionReactComponent;
}
