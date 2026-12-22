/** The `getMenuBuildStatus` field's selection, shared by every document that reads a menu's build status, so they cannot drift. */
export const GET_MENU_BUILD_STATUS_SELECTION = /* GraphQL */ `
    data {
        building
        outdated
        stopReason
        slugConflict
        languages {
            menuId
            language
            builtAt
            error {
                message
                at
            }
        }
        nodeIssues
        targetTitles
    }
    error {
        code
        message
        data
    }
`;
