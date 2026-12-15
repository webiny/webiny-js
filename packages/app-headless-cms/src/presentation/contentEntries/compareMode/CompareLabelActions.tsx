import React from "react";
import { createContext } from "react";
import { useContext } from "react";
import { useId } from "react";
import { useLayoutEffect } from "react";
import { useMemo } from "react";
import { useRef } from "react";
import { useState } from "react";
import { FormComponentLabel } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";

interface ILabelActions {
    /** "Viewed" and "Restore", ready to render. */
    actions: React.ReactNode;
    /** The first label row of the field takes the actions, so a field with more labels shows them once. */
    claim(ownerId: string): boolean;
    release(ownerId: string): void;
}

const LabelActionsContext = createContext<ILabelActions | null>(null);

/**
 * Gives the actions of a changed field to its label row. `null` actions clear them, so a field
 * nested inside a changed one does not pick them up.
 */
export const LabelActionsProvider = ({
    actions,
    children
}: {
    actions: React.ReactNode;
    children: React.ReactNode;
}) => {
    const owner = useRef<string | null>(null);
    const value = useMemo<ILabelActions | null>(() => {
        if (!actions) {
            return null;
        }
        return {
            actions,
            claim: ownerId => {
                if (owner.current === null || owner.current === ownerId) {
                    owner.current = ownerId;
                    return true;
                }
                return false;
            },
            release: ownerId => {
                if (owner.current === ownerId) {
                    owner.current = null;
                }
            }
        };
    }, [actions]);
    return <LabelActionsContext.Provider value={value}>{children}</LabelActionsContext.Provider>;
};

/**
 * The actions at the right end of a label row, in a box with no height. They can be taller than
 * the label's text without making the row taller, so the field stays as tall as on the baseline.
 */
export const LabelActionsBox = ({ children }: { children: React.ReactNode }) => {
    return <span className={"flex h-0 shrink-0 items-center gap-xs"}>{children}</span>;
};

/** Puts the actions of a changed field in compare mode at the end of the field's label row. */
export const CompareLabelActions = FormComponentLabel.createDecorator(Original => {
    return function CompareLabelActions(props) {
        const context = useContext(LabelActionsContext);
        const ownerId = useId();
        const [owns, setOwns] = useState(false);
        const hasText = !!props.text;

        // Claims after commit, so a render React throws away never holds the claim.
        useLayoutEffect(() => {
            if (!context || !hasText || !context.claim(ownerId)) {
                return;
            }
            setOwns(true);
            return () => {
                setOwns(false);
                context.release(ownerId);
            };
        }, [context, hasText, ownerId]);

        if (!context || !owns) {
            return <Original {...props} />;
        }

        return (
            <div className={"mb-xs flex items-center gap-sm"}>
                <Original {...props} className={cn(props.className, "mb-0 min-w-0 flex-1")} />
                <LabelActionsBox>{context.actions}</LabelActionsBox>
            </div>
        );
    };
});
