import type { Sorting } from "./Sorting.js";
import type { SortingDTO } from "./Sorting.js";

export type DbSorting = `${string}_ASC` | `${string}_DESC`;

export interface ColumnSorting {
    id: string;
    desc: boolean;
}

export class SortingMapper {
    static toDTO(data: Sorting | SortingDTO): SortingDTO {
        const { field, order } = data;

        return {
            field,
            order
        };
    }

    static fromColumnToDTO(data: ColumnSorting): SortingDTO {
        const { id, desc } = data;

        return {
            field: id,
            order: desc ? "desc" : "asc"
        };
    }

    static fromDTOtoColumn(data: SortingDTO): ColumnSorting {
        const { field, order } = data;

        return {
            id: field,
            desc: order === "desc"
        };
    }

    static fromDTOtoDb(data: SortingDTO): DbSorting {
        const { field, order } = data;

        if (order === "asc") {
            return `${field}_ASC`;
        }

        return `${field}_DESC`;
    }
}
