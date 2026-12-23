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
