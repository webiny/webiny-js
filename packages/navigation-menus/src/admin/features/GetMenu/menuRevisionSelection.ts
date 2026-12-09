/** The fields of a menu revision, shared by every document that reads or writes a menu, so they cannot drift. */
export const MENU_REVISION_SELECTION = /* GraphQL */ `
    id
    menuId
    version
    status
    locked
    title
    language
    tree
    settings
    savedOn
    savedBy {
        id
        displayName
        type
    }
`;
