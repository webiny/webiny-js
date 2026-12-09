/** The `listSettingsFields` field's selection, shared by every document that reads the settings fields, so they cannot drift. */
export const SETTINGS_FIELDS_SELECTION = /* GraphQL */ `
    data {
        key
        label
        group
        description
    }
    error {
        code
        message
        data
    }
`;
