let counter = 0;

/** A key for a new or read condition row, unique for the page's lifetime. */
export const createRowKey = (): string => {
    counter += 1;
    return `condition-${counter}`;
};
