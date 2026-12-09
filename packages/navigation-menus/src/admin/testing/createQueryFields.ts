import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";

/** Fields of every value type, CMS-like: all with `emptyOperators` except `folderId` and `path`. */
export const createQueryFields = (): QueryField[] => [
    {
        id: "title",
        label: "Title",
        valueType: "text",
        operators: ["eq", "not", "in", "not_in", "contains", "startsWith"],
        sortable: true,
        emptyOperators: true
    },
    {
        id: "path",
        label: "Path",
        valueType: "text",
        operators: ["eq", "startsWith"],
        sortable: false
    },
    {
        id: "price",
        label: "Price",
        valueType: "number",
        operators: ["eq", "not", "in", "not_in", "lt", "gte", "between", "not_between"],
        sortable: true,
        emptyOperators: true
    },
    {
        id: "active",
        label: "Active",
        valueType: "boolean",
        operators: ["eq", "not"],
        sortable: false,
        emptyOperators: true
    },
    {
        id: "publishedOn",
        label: "Published on",
        valueType: "date",
        operators: ["eq", "not", "lt", "lte", "gt", "gte"],
        sortable: true,
        emptyOperators: true
    },
    {
        id: "category",
        label: "Category",
        valueType: "choice",
        operators: ["eq", "not", "in", "not_in"],
        sortable: true,
        options: [
            { label: "Energy", value: "energy" },
            { label: "Water", value: "water" }
        ],
        emptyOperators: true
    },
    {
        id: "rating",
        label: "Rating",
        valueType: "choice",
        operators: ["eq", "in"],
        sortable: false,
        options: [
            { label: "One", value: 1 },
            { label: "Two", value: 2 }
        ],
        emptyOperators: true
    },
    {
        id: "folderId",
        label: "Folder",
        valueType: "choice",
        operators: ["eq"],
        sortable: false,
        options: [{ label: "Products", value: "f1" }],
        note: "This folder only. Entries in its subfolders are not included."
    },
    {
        id: "summary",
        label: "Summary",
        valueType: "text",
        operators: ["contains"],
        sortable: false,
        emptyOperators: true
    },
    {
        id: "created",
        label: "Created",
        valueType: "date",
        operators: [],
        sortable: true
    }
];
