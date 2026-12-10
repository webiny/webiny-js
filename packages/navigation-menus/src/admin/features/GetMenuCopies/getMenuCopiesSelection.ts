/** The `getMenuCopies` field's selection, shared by every document that reads a menu's copies, so they cannot drift. */
export const GET_MENU_COPIES_SELECTION = /* GraphQL */ `
    data {
        rootMenuId
        root {
            menuId
            title
            language
            status
        }
        copies {
            menuId
            title
            language
            status
            syncMode
            sourceHasChanges
            syncPending
            syncRecommended
            publishPending
            flags {
                nodes
                translated
                needsTranslation
                missingTranslation
            }
            syncError {
                message
                at
            }
        }
    }
    error {
        code
        message
        data
    }
`;
