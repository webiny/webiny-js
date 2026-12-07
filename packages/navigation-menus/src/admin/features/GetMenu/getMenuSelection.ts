/** The `getMenu` field's selection, shared by every document that reads a menu, so they cannot drift. */
export const GET_MENU_SELECTION = /* GraphQL */ `
    data {
        menu {
            id
            menuId
            version
            status
            locked
            title
            language
            tree
            savedOn
            savedBy {
                id
                displayName
                type
            }
        }
        group {
            groupId
            rootMenuId
            slug
            duplicating
        }
        record {
            menuId
            groupId
            source
            syncMode
        }
        publishedRevisionId
        token {
            systemStamp
            savedOn
            latestRevisionId
            publishedRevisionId
        }
    }
    error {
        code
        message
        data
    }
`;
