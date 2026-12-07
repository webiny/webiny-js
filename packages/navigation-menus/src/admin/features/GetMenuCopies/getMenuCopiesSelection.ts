/** The `getMenuCopies` field's selection, shared by every document that reads a menu's copies, so they cannot drift. */
export const GET_MENU_COPIES_SELECTION = /* GraphQL */ `
    data {
        rootMenuId
        copies {
            menuId
            title
            language
            status
            syncMode
        }
    }
    error {
        code
        message
        data
    }
`;
