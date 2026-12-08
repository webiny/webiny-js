import type React from "react";
import { createContext } from "react";
import { useContext } from "react";

export interface FieldCommentSlot {
    /** The field's comment control, ready to render. */
    control: React.ReactNode;
    /**
     * Claims the control for one label row. The first label row of a field wins, so a field that
     * renders more labels (a checkbox group's options) still shows the control once.
     */
    claim(ownerId: string): boolean;
    /** Tells the field wrapper whether a label row renders the control, so it can skip the fallback. */
    setInLabel(ownerId: string, inLabel: boolean): void;
}

const FieldCommentSlotContext = createContext<FieldCommentSlot | null>(null);

export const FieldCommentSlotProvider = FieldCommentSlotContext.Provider;

export const useFieldCommentSlot = () => {
    return useContext(FieldCommentSlotContext);
};
