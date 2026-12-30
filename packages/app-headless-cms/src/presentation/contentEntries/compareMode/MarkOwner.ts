import { createContext } from "react";
import { useContext } from "react";
import { useLayoutEffect } from "react";

/** Tells the field slot around it that something inside marks its own changes. Returns the undo. */
export type AddMarkOwner = () => () => void;

export const MarkOwnerContext = createContext<AddMarkOwner | null>(null);

/** While `active`, the field slot around this leaves the marks and the alignment to it. */
export const useMarkOwner = (active: boolean): void => {
    const add = useContext(MarkOwnerContext);
    useLayoutEffect(() => {
        return active && add ? add() : undefined;
    }, [active, add]);
};
