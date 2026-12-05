import React from "react";
import { EmptyState } from "@webiny/admin-ui";

export interface PlaceholderViewProps {
    title: string;
}

// Temporary screen, replaced by the real views in later plan parts.
export const PlaceholderView = ({ title }: PlaceholderViewProps) => {
    return <EmptyState title={title} />;
};
