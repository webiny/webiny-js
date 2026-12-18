import React from "react";
import { Loader } from "@webiny/admin-ui";

export interface ConsentLoadingProps {
    text: string;
}

export const ConsentLoading = ({ text }: ConsentLoadingProps) => {
    return (
        <div className={"flex justify-center py-lg"}>
            <Loader text={text} />
        </div>
    );
};
