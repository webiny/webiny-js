import React from "react";

/*
 * Stands in for an `@webiny/icons` svg import. Without it the import has no `ReactComponent`, so
 * every admin-ui component that draws an icon throws while rendering.
 */
export const ReactComponent = (props: React.SVGProps<SVGSVGElement>) => {
    return <svg data-testid="svg-icon" {...props} />;
};

export default "svg-stub";
