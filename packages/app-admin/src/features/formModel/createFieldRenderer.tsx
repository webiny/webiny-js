import React, { useEffect, useRef, useState } from "react";
import { observer } from "mobx-react-lite";
import { makeDecoratable } from "@webiny/react-composition";
import type { IFieldVM, IObjectFieldVM, FieldRendererSettings } from "./abstractions.js";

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

// How long the field stays visually highlighted after focus lands, so the user's eye is drawn
// to where "jump to field" (a comment locator, a form error) scrolled to.
const FOCUS_HIGHLIGHT_MS = 1800;

// The tint behind the field, and an 8px spread of the same tint so it reaches past the field's
// edges. A shadow paints around the field without taking up room. Padding with a matching
// negative margin left the padded box sticking out of the field, so a scroll area around a form
// always had a few pixels to scroll.
// Off, both go to transparent rather than to none, so the tint fades out in place.
const FOCUS_HIGHLIGHT_TINT = "var(--color-primary-100)";
const focusHighlightShadow = (color: string) => `0 0 0 8px ${color}`;

// Where the cursor goes when focus lands on a field. Toggles, checkboxes and radios are left out:
// focus on them does nothing useful. A field with none of these (a reference, a file) only gets
// the tint.
const FOCUSABLE_CONTROL =
    "input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not(:disabled), textarea:not(:disabled), [contenteditable=true]";

const ScrollOnFocus = observer(
    ({ field, children }: { field: IFieldVM; children: React.ReactNode }) => {
        const ref = useRef<HTMLDivElement>(null);
        const [highlighted, setHighlighted] = useState(false);
        const highlightTimer = useRef<number | null>(null);

        useEffect(() => {
            if (field.focusRequested && ref.current) {
                setTimeout(() => {
                    ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                    // `preventScroll`, so focus doesn't jump the page ahead of the smooth scroll.
                    ref.current
                        ?.querySelector<HTMLElement>(FOCUSABLE_CONTROL)
                        ?.focus({ preventScroll: true });
                }, 150);
                // Flash a highlight so it's obvious where focus landed. The timer is kept in a
                // ref (not tied to the effect cleanup) so clearing the focus request below — which
                // re-runs this effect — doesn't cut the highlight short.
                setHighlighted(true);
                if (highlightTimer.current) {
                    window.clearTimeout(highlightTimer.current);
                }
                highlightTimer.current = window.setTimeout(
                    () => setHighlighted(false),
                    FOCUS_HIGHLIGHT_MS
                );
            }
            field.clearFocusRequest();
        }, [field.focusRequested]);

        useEffect(() => {
            return () => {
                if (highlightTimer.current) {
                    window.clearTimeout(highlightTimer.current);
                }
            };
        }, []);

        return (
            <div
                ref={ref}
                data-field-path={field.qualifiedName}
                style={{
                    borderRadius: "var(--radius-md)",
                    transition: "box-shadow .6s ease, background-color .6s ease",
                    boxShadow: focusHighlightShadow(
                        highlighted ? FOCUS_HIGHLIGHT_TINT : "transparent"
                    ),
                    backgroundColor: highlighted ? FOCUS_HIGHLIGHT_TINT : "transparent"
                }}
            >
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
