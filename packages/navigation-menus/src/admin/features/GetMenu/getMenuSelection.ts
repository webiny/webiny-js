import { MENU_GROUP_SELECTION } from "./menuGroupSelection.js";
import { MENU_REVISION_SELECTION } from "./menuRevisionSelection.js";
import { MENU_EDIT_TOKEN_SELECTION } from "./menuEditTokenSelection.js";

export const GET_MENU_SELECTION = /* GraphQL */ `
    data {
        menu {
            ${MENU_REVISION_SELECTION}
        }
        group {
            ${MENU_GROUP_SELECTION}
        }
        record {
            menuId
            groupId
            source
            syncMode
        }
        publishedRevisionId
        token {
            ${MENU_EDIT_TOKEN_SELECTION}
        }
    }
    error {
        code
        message
        data
    }
`;
