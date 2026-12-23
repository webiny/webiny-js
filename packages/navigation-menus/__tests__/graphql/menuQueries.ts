const ERROR_FIELDS = /* GraphQL */ `
    error {
        code
        message
        data
    }
`;

const MENU_FIELDS = /* GraphQL */ `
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
    createdOn
    savedBy {
        id
        displayName
        type
    }
    createdBy {
        id
        displayName
        type
    }
`;

const TOKEN_FIELDS = /* GraphQL */ `
    systemStamp
    savedOn
    latestRevisionId
    publishedRevisionId
`;

export const WARNING_FIELDS = /* GraphQL */ `
    level
    language
    nodeId
    key
    code
    message
`;

export const CREATE_MENU = /* GraphQL */ `
    mutation CreateMenu($input: NavigationMenuCreateInput!) {
        navigationMenus {
            createMenu(input: $input) {
                data {
                    menu {
                        ${MENU_FIELDS}
                    }
                    token {
                        ${TOKEN_FIELDS}
                    }
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const CREATE_MENU_COPY = /* GraphQL */ `
    mutation CreateMenuCopy($input: NavigationMenuCopyInput!) {
        navigationMenus {
            createMenuCopy(input: $input) {
                data {
                    menu {
                        ${MENU_FIELDS}
                    }
                    token {
                        ${TOKEN_FIELDS}
                    }
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const PREVIEW_MENU_COPY = /* GraphQL */ `
    query PreviewMenuCopy($menuId: ID!, $language: String!) {
        navigationMenus {
            previewMenuCopy(menuId: $menuId, language: $language) {
                data {
                    nodes
                    mapped
                    missingTranslation
                    needsTranslation
                    languageTaken
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const GET_MENU_COPIES = /* GraphQL */ `
    query GetMenuCopies($menuId: ID!) {
        navigationMenus {
            getMenuCopies(menuId: $menuId) {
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
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const GET_MENU_SOURCE_CHANGES = /* GraphQL */ `
    query GetMenuSourceChanges($menuId: ID!) {
        navigationMenus {
            getMenuSourceChanges(menuId: $menuId) {
                data {
                    kind
                    sourceNodeId
                    nodeId
                    title
                    settings
                    fieldLabels
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const GET_MENU = /* GraphQL */ `
    query GetMenu($menuId: ID!, $revision: String) {
        navigationMenus {
            getMenu(menuId: $menuId, revision: $revision) {
                data {
                    menu {
                        ${MENU_FIELDS}
                    }
                    group {
                        groupId
                        rootMenuId
                        slug
                        slugLocked
                    }
                    record {
                        menuId
                        groupId
                        source
                        syncMode
                    }
                    publishedRevisionId
                    token {
                        ${TOKEN_FIELDS}
                    }
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const GET_MENU_SYSTEM_STAMP = /* GraphQL */ `
    query GetMenuSystemStamp($menuId: ID!) {
        navigationMenus {
            getMenu(menuId: $menuId) {
                data {
                    menu {
                        systemStamp
                    }
                }
            }
        }
    }
`;

export const LIST_MENUS = /* GraphQL */ `
    query ListMenus($search: String, $language: String, $limit: Int, $after: String) {
        navigationMenus {
            listMenus(search: $search, language: $language, limit: $limit, after: $after) {
                data {
                    menuId
                    title
                    language
                    status
                    version
                    savedOn
                    savedBy {
                        id
                        displayName
                        type
                    }
                    groupId
                    slug
                    isRoot
                    duplicating
                    publishedRevisionId
                }
                meta {
                    cursor
                    hasMoreItems
                    totalCount
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const LIST_MENU_REVISIONS = /* GraphQL */ `
    query ListMenuRevisions($menuId: ID!) {
        navigationMenus {
            listMenuRevisions(menuId: $menuId) {
                data {
                    id
                    version
                    status
                    savedOn
                    bySync
                    savedBy {
                        id
                        displayName
                        type
                    }
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const LIST_NODE_TYPES = /* GraphQL */ `
    query ListNodeTypes {
        navigationMenus {
            listNodeTypes {
                data {
                    type
                    label
                    group
                    languageAware
                    expands
                    overridableSettings {
                        overrideKey
                        settingKey
                    }
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const DESCRIBE_NODE_TYPE = /* GraphQL */ `
    query DescribeNodeType($type: String!, $input: JSON) {
        navigationMenus {
            describeNodeType(type: $type, input: $input) {
                data
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const LIST_NODE_FIELDS = /* GraphQL */ `
    query ListNodeFields {
        navigationMenus {
            listNodeFields {
                data {
                    fields
                    layout
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const UPDATE_MENU = /* GraphQL */ `
    mutation UpdateMenu($input: NavigationMenuUpdateInput!) {
        navigationMenus {
            updateMenu(input: $input) {
                data {
                    menu {
                        ${MENU_FIELDS}
                    }
                    token {
                        ${TOKEN_FIELDS}
                    }
                    warnings {
                        ${WARNING_FIELDS}
                    }
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const PUBLISH_MENU = /* GraphQL */ `
    mutation PublishMenu($revisionId: ID!, $token: NavigationMenuEditTokenInput!) {
        navigationMenus {
            publishMenu(revisionId: $revisionId, token: $token) {
                data {
                    menu {
                        ${MENU_FIELDS}
                    }
                    token {
                        ${TOKEN_FIELDS}
                    }
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const PUBLISH_MENU_WITH_ORIGIN = /* GraphQL */ `
    mutation PublishMenuWithOrigin(
        $revisionId: ID!
        $token: NavigationMenuEditTokenInput!
        $origin: String
    ) {
        navigationMenus {
            publishMenu(revisionId: $revisionId, token: $token, origin: $origin) {
                data {
                    menu {
                        id
                    }
                }
            }
        }
    }
`;

export const UNPUBLISH_MENU = /* GraphQL */ `
    mutation UnpublishMenu($menuId: ID!, $token: NavigationMenuEditTokenInput!) {
        navigationMenus {
            unpublishMenu(menuId: $menuId, token: $token) {
                data {
                    menu {
                        ${MENU_FIELDS}
                    }
                    token {
                        ${TOKEN_FIELDS}
                    }
                    syncModeChanged
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const CHANGE_MENU_SYNC_MODE = /* GraphQL */ `
    mutation ChangeMenuSyncMode($menuId: ID!, $syncMode: String!) {
        navigationMenus {
            changeMenuSyncMode(menuId: $menuId, syncMode: $syncMode) {
                data {
                    menuId
                    groupId
                    source
                    syncMode
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const SYNC_MENU_COPY = /* GraphQL */ `
    mutation SyncMenuCopy($menuId: ID!) {
        navigationMenus {
            syncMenuCopy(menuId: $menuId) {
                data
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const DETACH_MENU_COPY = /* GraphQL */ `
    mutation DetachMenuCopy($menuId: ID!, $slug: String!) {
        navigationMenus {
            detachMenuCopy(menuId: $menuId, slug: $slug) {
                data {
                    groupId
                    rootMenuId
                    slug
                    slugLocked
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const CHECK_MENU_SLUG = /* GraphQL */ `
    query CheckMenuSlug($slug: String!, $groupId: ID) {
        navigationMenus {
            checkMenuSlug(slug: $slug, groupId: $groupId) {
                data {
                    available
                    takenBy {
                        groupId
                        rootMenuId
                        title
                    }
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const RESTORE_MENU_NODES = /* GraphQL */ `
    mutation RestoreMenuNodes(
        $menuId: ID!
        $nodeIds: [ID!]!
        $token: NavigationMenuEditTokenInput!
    ) {
        navigationMenus {
            restoreMenuNodes(menuId: $menuId, nodeIds: $nodeIds, token: $token) {
                data {
                    menu {
                        ${MENU_FIELDS}
                    }
                    token {
                        ${TOKEN_FIELDS}
                    }
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const DELETE_MENU = /* GraphQL */ `
    mutation DeleteMenu($menuId: ID!) {
        navigationMenus {
            deleteMenu(menuId: $menuId) {
                data
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const DELETE_MENU_REVISION = /* GraphQL */ `
    mutation DeleteMenuRevision($revisionId: ID!) {
        navigationMenus {
            deleteMenuRevision(revisionId: $revisionId) {
                data
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const CHANGE_MENU_SLUG = /* GraphQL */ `
    mutation ChangeMenuSlug($groupId: ID!, $slug: String!) {
        navigationMenus {
            changeMenuSlug(groupId: $groupId, slug: $slug) {
                data {
                    groupId
                    rootMenuId
                    slug
                    slugLocked
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const GET_SETTINGS = /* GraphQL */ `
    query GetSettings {
        navigationMenus {
            getSettings {
                data {
                    settings {
                        global
                        languages
                    }
                    hash
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const UPDATE_SETTINGS = /* GraphQL */ `
    mutation UpdateSettings($input: NavigationSettingsUpdateInput!) {
        navigationMenus {
            updateSettings(input: $input) {
                data {
                    settings {
                        global
                        languages
                    }
                    hash
                    warnings {
                        ${WARNING_FIELDS}
                    }
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const LIST_SETTINGS_FIELDS = /* GraphQL */ `
    query ListSettingsFields {
        navigationMenus {
            listSettingsFields {
                data {
                    key
                    label
                    group
                    description
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const LIST_SETTING_PLACEHOLDERS = /* GraphQL */ `
    query ListSettingPlaceholders($key: String!, $context: JSON) {
        navigationMenus {
            listSettingPlaceholders(key: $key, context: $context) {
                data {
                    key
                    label
                    kind
                    uniquePerEntry
                    warning {
                        code
                        message
                    }
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const PREVIEW_SETTING = /* GraphQL */ `
    query PreviewSetting($key: String!, $value: String!, $context: JSON) {
        navigationMenus {
            previewSetting(key: $key, value: $value, context: $context) {
                data {
                    url
                    reason
                    placeholder
                    errors
                    warnings {
                        code
                        message
                    }
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const GET_MENU_EFFECTIVE_SETTINGS = /* GraphQL */ `
    query GetMenuEffectiveSettings($menuId: ID!, $revision: String) {
        navigationMenus {
            getMenuEffectiveSettings(menuId: $menuId, revision: $revision) {
                data {
                    values {
                        key
                        value
                        source
                    }
                    levels {
                        level
                        values
                    }
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const DUPLICATE_MENU_GROUP = /* GraphQL */ `
    mutation DuplicateMenuGroup($menuId: ID!, $slug: String!, $title: String!) {
        navigationMenus {
            duplicateMenuGroup(menuId: $menuId, slug: $slug, title: $title) {
                data {
                    groupId
                    rootMenuId
                    slug
                    duplicating
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const RETRY_MENU_GROUP_DUPLICATE = /* GraphQL */ `
    mutation RetryMenuGroupDuplicate($groupId: ID!) {
        navigationMenus {
            retryMenuGroupDuplicate(groupId: $groupId) {
                data
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const GET_MENU_GROUP_DUPLICATE_STATUS = /* GraphQL */ `
    query GetMenuGroupDuplicateStatus($groupId: ID!) {
        navigationMenus {
            getMenuGroupDuplicateStatus(groupId: $groupId) {
                data {
                    duplicating
                    running
                    created
                    total
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const LIST_MENU_SUMMARIES = /* GraphQL */ `
    query ListMenuSummaries {
        navigationMenus {
            listMenuSummaries {
                data {
                    items {
                        menuId
                        title
                        language
                        status
                        version
                        savedOn
                        savedBy {
                            id
                            displayName
                            type
                        }
                        modifiedBySync
                        groupId
                        slug
                        isRoot
                        rootMenuId
                        copyCount
                        syncMode
                        publishedRevisionId
                        changesPending
                        slugConflict
                        duplicating
                        duplicate {
                            created
                            total
                            running
                        }
                        build {
                            building
                            builtAt
                            error {
                                message
                                at
                            }
                            failedLanguages
                            languages
                        }
                        issues {
                            broken
                            urlNotBuilt
                            unknownType
                            queryInvalid
                        }
                        translation {
                            nodes
                            translated
                            needsTranslation
                            missingTranslation
                        }
                        syncError {
                            message
                            at
                        }
                        needsAttention
                    }
                    truncated
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const GET_CODE_CHANGES = /* GraphQL */ `
    query GetCodeChanges {
        navigationMenus {
            getCodeChanges {
                data {
                    builtMenus
                    outdatedMenus
                    changes {
                        part
                        names
                    }
                    truncated
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

export const PREVIEW_LIST_NODES = /* GraphQL */ `
    query PreviewListNodes($input: NavigationListNodesPreviewInput!) {
        navigationMenus {
            previewListNodes(input: $input) {
                data {
                    nodeId
                    nodes {
                        key
                        title
                        url
                        path
                        reason
                    }
                    totalCount
                    queryError {
                        code
                        field
                        area
                        message
                    }
                    issues {
                        path
                        nodeId
                        code
                        message
                    }
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;
