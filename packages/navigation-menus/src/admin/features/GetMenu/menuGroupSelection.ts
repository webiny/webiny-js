/** The fields of a menu group, shared by every document that reads or writes a group, so they cannot drift. */
export const MENU_GROUP_SELECTION = /* GraphQL */ `
    groupId
    rootMenuId
    slug
    duplicating
    slugLocked
`;
