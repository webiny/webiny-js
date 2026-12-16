import React, { useMemo, useRef } from "react";
import { Await, Property, useIdGenerator } from "@webiny/react-properties";
import { type z } from "zod";
import { type DefineExtensionParams, type ExtensionReactComponentProps } from "./types.js";
import { ExtensionRenderPropsModel } from "./models/ExtensionRenderPropsModel.js";
import { assertHostingType } from "~/extensions/hosting/assertHostingType.js";
import { getExtensionImplementation } from "~/extensions/hosting/getExtensionImplementation.js";

const KeyValues = (props: Record<string, any>) => {
    const getId = useIdGenerator("");
    return Object.entries(props).map(([key, value]) => {
        return <Property key={key} name={key} id={getId(key)} value={value} />;
    });
};

export function createExtensionReactComponent<TParamsSchema extends z.ZodTypeAny>(
    extensionParams: DefineExtensionParams<TParamsSchema>
) {
    type Props = ExtensionReactComponentProps<TParamsSchema>;

    // `render`'s props are typed per schema definition (`ExtensionRenderProps`), and
    // `ExtensionRenderPropsModel` gives it those at runtime.
    const render = extensionParams.render as
        | ((props: Record<string, unknown>) => React.ReactNode)
        | undefined;

    const ExtensionProperty: React.FC<Props> = props => {
        const { name, remove, before, after, ...keyValues } = props;

        const getId = useIdGenerator(extensionParams.type);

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

        // The property tree keeps the params as written. Validation parses them from there.
        // @ts-expect-error move KeyValues back inside the Property component to avoid this error
        const KeyValuesComponent = parentProps => <KeyValues {...parentProps} {...keyValues} />;

        /*
         * New render props only when the props change, value for value. Each gets its own `key`, so an
         * `<Await>` for an async parse is remounted and resolves the new props, and isn't remounted
         * when a parent merely re-renders.
         */
        const resolution = useRef<{ key: number; renderProps: ExtensionRenderPropsModel } | null>(
            null
        );
        if (render && !resolution.current?.renderProps.isFor(props)) {
            const renderProps = ExtensionRenderPropsModel.from(
                extensionParams.paramsSchema,
                keyValues as Record<string, unknown>,
                props as Record<string, unknown>
            );
            resolution.current = { key: (resolution.current?.key ?? 0) + 1, renderProps };
        }

        let rendered: React.ReactNode = null;
        if (render && resolution.current) {
            const { key, renderProps } = resolution.current;
            if (renderProps.isReady()) {
                rendered = render(renderProps.toProps());
            } else {
                rendered = (
                    <Await key={key} fn={() => renderProps.resolve()}>
                        {resolved => render(resolved)}
                    </Await>
                );
            }
        }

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
                    <KeyValuesComponent />
                </Property>
                {rendered}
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
