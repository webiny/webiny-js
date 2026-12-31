import React from "react";
import { Heading } from "@webiny/admin-ui";

interface MoveSectionProps {
    title: string;
    children: React.ReactNode;
}

export const MoveSection = ({ title, children }: MoveSectionProps) => {
    return (
        <section className={"flex flex-col gap-sm"}>
            <Heading level={6}>{title}</Heading>
            {children}
        </section>
    );
};
