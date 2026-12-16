import React from "react";
import type { ReviewListRowVm } from "../abstractions.js";

export interface ReviewListContentTypeCellProps {
    row: ReviewListRowVm;
}

export const ReviewListContentTypeCell = ({ row }: ReviewListContentTypeCellProps) => {
    return <>{row.contentTypeLabel ?? ""}</>;
};
