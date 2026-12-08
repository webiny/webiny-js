import React from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { observer } from "mobx-react-lite";
import { makeDecoratable } from "@webiny/react-composition";
import type { IFieldVM } from "./abstractions.js";
import type { IObjectFieldVM } from "./abstractions.js";
import type { FieldRendererSettings } from "./abstractions.js";
import { afterScrollSettles } from "./afterScrollSettles.js";
import { flashFocusTarget } from "./flashFocusTarget.js";

/**
 * Decoratable wrapper rendered around every leaf field's content. Features can decorate it to
 * inject per-field UI (e.g. a comment marker) keyed on `field.qualifiedName`, without forking
 * the form. By default it renders the field content unchanged.
 */
export const FormFieldWrapper = makeDecoratable(
    "FormFieldWrapper",
    ({ children }: { field: IFieldVM; children?: React.ReactNode }) => {
        return <>{children}</>;
    }
);

type RendererField<TName extends string> = IFieldVM & {
    rendererSettings: FieldRendererSettings<TName>;
};

type ObjectRendererField<TName extends string> = IObjectFieldVM & {
    rendererSettings: FieldRendererSettings<TName>;
};

type FieldRendererFn<TName extends string> = (props: {
    field: RendererField<TName>;
}) => React.ReactNode;

// How long the field stays marked after focus lands, so the user's eye is drawn to where
// "jump to field" (the layout panel, a comment locator, a form error) scrolled to.
const FOCUS_HIGHLIGHT_MS = 1800;

const ScrollOnFocus = observer(
    ({ field, children }: { field: IFieldVM; children: React.ReactNode }) => {
        const ref = useRef<HTMLDivElement>(null);
        // Cancels the pending scroll or the running highlight. Kept in a ref (not tied to the
        // effect cleanup) so clearing the focus request below, which re-runs this effect,
        // doesn't cut the highlight short.
        const cancelHighlight = useRef<(() => void) | null>(null);

        useEffect(() => {
            if (field.focusRequested && ref.current) {
                cancelHighlight.current?.();
                const timer = window.setTimeout(() => {
                    if (!ref.current) {
                        return;
                    }
                    const el = ref.current;
                    el.scrollIntoView({ behavior: "smooth", block: "center" });
                    // Marked once the scroll stops, so the user sees the cue appear rather than
                    // finding it half faded at the end of the scroll.
                    cancelHighlight.current = afterScrollSettles(el, () => {
                        cancelHighlight.current = flashFocusTarget(el, FOCUS_HIGHLIGHT_MS);
                    });
                }, 150);
                cancelHighlight.current = () => window.clearTimeout(timer);
            }
            field.clearFocusRequest();
        }, [field.focusRequested]);

        useEffect(() => {
            return () => cancelHighlight.current?.();
        }, []);

        return (
            <div ref={ref} data-field-path={field.qualifiedName}>
                <FormFieldWrapper field={field}>{children}</FormFieldWrapper>
            </div>
        );
    }
);

export function createFieldRenderer<TName extends string = string>(
    render: FieldRendererFn<TName>
): React.ComponentType<{ field: IFieldVM }> {
    const Inner = observer(render as FieldRendererFn<string>) as unknown as React.ComponentType<{
        field: IFieldVM;
    }>;

    const Wrapper = observer(({ field }: { field: IFieldVM }) => (
        <ScrollOnFocus field={field}>
            <Inner field={field} />
        </ScrollOnFocus>
    ));

    return Wrapper as unknown as React.ComponentType<{ field: IFieldVM }>;
}

export function createObjectFieldRenderer<TName extends string = string>(
    render: (props: { field: ObjectRendererField<TName> }) => React.ReactNode
): React.ComponentType<{ field: IFieldVM }> {
    const Wrapped = (props: { field: IFieldVM }) => {
        if (props.field.type !== "object") {
            return null;
        }
        return (render as (p: { field: IFieldVM }) => React.ReactNode)(props);
    };
    return observer(Wrapped) as unknown as React.ComponentType<{ field: IFieldVM }>;
}
