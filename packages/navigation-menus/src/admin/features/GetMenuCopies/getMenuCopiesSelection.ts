export const GET_MENU_COPIES_SELECTION = /* GraphQL */ `
    data {
        rootMenuId
        root {
            menuId
            title
            language
            status
            changesPending
        }
        copies {
            menuId
            title
            language
            status
            changesPending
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
