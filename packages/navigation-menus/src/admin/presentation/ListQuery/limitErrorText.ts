/**
 * The Limit error over `maxLimit`. `changedMaximum` (the limit still equals the stored one) adds
 * that the maximum changed after the rule was saved; placeholder without it.
 */
export const limitErrorText = (maxLimit: number, changedMaximum: boolean): string => {
    if (changedMaximum) {
        return `Use ${maxLimit} or less. The maximum changed after this rule was saved.`;
    }
    return `Use ${maxLimit} or less.`;
};
