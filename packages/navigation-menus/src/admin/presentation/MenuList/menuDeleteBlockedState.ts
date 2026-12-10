import type { MenuDeleteBlockedCopy, MenuDeleteBlockedState } from "./abstractions.js";

/** The blocked dialog; "Delete menu" is on once no copy is left. */
export const menuDeleteBlockedState = (
    menuId: string,
    title: string,
    copies: MenuDeleteBlockedCopy[]
): MenuDeleteBlockedState => ({
    kind: "blocked",
    menuId,
    title,
    copies,
    canDeleteMenu: copies.length === 0
});
