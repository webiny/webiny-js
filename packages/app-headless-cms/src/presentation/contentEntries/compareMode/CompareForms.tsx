import React from "react";
import { useCallback } from "react";
import { useMemo } from "react";
import { useState } from "react";
import { observable } from "mobx";
import { runInAction } from "mobx";
import { createReactiveComponent } from "@webiny/app-admin";
import { FormView } from "@webiny/app-admin";
import { FormOpenStateContext } from "@webiny/app-admin";
import type { IFormOpenState } from "@webiny/app-admin";
import type { IFormVM } from "@webiny/app-admin";
import type { IOpenStateKey } from "@webiny/app-admin";
import { cn } from "@webiny/admin-ui";
import type { EntryDiff } from "~/domain/contentEntry/diff/index.js";
import type { EntryDiffSide } from "~/domain/contentEntry/diff/index.js";
import { ContentEntryForm } from "~/presentation/contentEntries/views/layout/ContentEntryForm.js";
import { CompareHighlightProvider } from "./CompareHighlightProvider.js";
import { anchorKey } from "./align/alignment.js";
import { useAlignment } from "./align/useAlignment.js";

/** The baseline's inputs look read-only: grey, no border. */
const READ_ONLY = [
    // A single line input draws its border on the element around it.
    "[&_div:has(>input)]:!border-transparent [&_div:has(>input)]:!bg-neutral-disabled [&_input]:!text-neutral-strong",
    "[&_textarea]:!border-transparent [&_textarea]:!bg-neutral-disabled [&_textarea]:!text-neutral-strong [&_textarea]:resize-none"
].join(" ");

/**
 * With "Changed" on, an unchanged field renders nothing, but its layout row stays and keeps the
 * gap after it. A row with no field in it, which is a row without an anchor, is left out.
 */
const CHANGED_ONLY = "[&_.grid-cols-12:not(:has([data-compare-anchor]))]:hidden";

interface CompareFormsProps {
    diff: EntryDiff;
    baselineForm: IFormVM;
    currentForm: IFormVM;
    changedOnly: boolean;
    baselineLabel: string;
    currentLabel: string;
    /** False when the form area is too narrow for two forms: the open form shows its marks alone. */
    baselineShown?: boolean;
}

/**
 * Both revisions as the editor renders them, side by side: the baseline read-only on the left,
 * the open revision's own form on the right. Matching fields and list items are kept level, and
 * opening an accordion on one side opens it on the other. Without the baseline, only the open
 * revision's form shows, with its marks.
 */
export const CompareForms = createReactiveComponent((props: CompareFormsProps) => {
    const { diff, baselineForm, currentForm, baselineShown = true } = props;
    const [left, setLeft] = useState<HTMLDivElement | null>(null);
    const [right, setRight] = useState<HTMLDivElement | null>(null);
    useAlignment(left, right);

    const values = useCallback(
        (side: EntryDiffSide) => {
            return side === "baseline" ? baselineForm.getData() : currentForm.getData();
        },
        [baselineForm, currentForm]
    );

    // One open state for both sides, by the key that is the same on both.
    const [open] = useState(() => observable.map<string, boolean>());
    const openStates = useMemo(() => {
        const forSide = (side: EntryDiffSide): IFormOpenState => {
            const key = ({ field, part, index }: IOpenStateKey) => {
                const path =
                    index === undefined ? field!.scopedName : `${field!.scopedName}.${index}`;
                return `${anchorKey(values(side), path)}:${part}`;
            };
            return {
                get: openKey => {
                    const isOpen = open.get(key(openKey));
                    if (isOpen !== undefined || openKey.part === "item" || !openKey.field) {
                        return isOpen;
                    }
                    // An object or a dynamic zone with a change inside starts open, so the change
                    // is on screen. List items keep their tags and stay as they are.
                    return diff.touches(side, openKey.field.scopedName) ? true : undefined;
                },
                set: (openKey, isOpen) => runInAction(() => open.set(key(openKey), isOpen))
            };
        };
        return { baseline: forSide("baseline"), current: forSide("current") };
    }, [open, values, diff]);

    const side = (name: EntryDiffSide, children: React.ReactNode) => (
        <FormOpenStateContext.Provider value={openStates[name]}>
            <CompareHighlightProvider
                diff={diff}
                side={name}
                values={values}
                changedOnly={props.changedOnly}
                baselineLabel={props.baselineLabel}
                currentLabel={props.currentLabel}
            >
                {children}
            </CompareHighlightProvider>
        </FormOpenStateContext.Provider>
    );

    const current = (
        <div
            ref={setRight}
            className={cn(
                "min-w-0 rounded-lg bg-neutral-base p-lg",
                props.changedOnly && CHANGED_ONLY
            )}
            data-testid={"cms.compare.current"}
        >
            {side("current", <ContentEntryForm />)}
        </div>
    );

    if (!baselineShown) {
        return current;
    }

    return (
        <div className={"grid grid-cols-2 items-start gap-md"}>
            {/* `inert`: the baseline is shown for reading. Its fields take no input. */}
            <div
                ref={setLeft}
                inert={true}
                className={cn(
                    "min-w-0 rounded-lg bg-neutral-base p-lg",
                    READ_ONLY,
                    props.changedOnly && CHANGED_ONLY
                )}
                data-testid={"cms.compare.baseline"}
            >
                {side(
                    "baseline",
                    <FormView name={"ContentEntryCompareBaseline"} form={baselineForm} />
                )}
            </div>
            {current}
        </div>
    );
});
