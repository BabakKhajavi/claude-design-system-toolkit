"use client";

import Box, { type BoxProps } from "@mui/material/Box";
import * as React from "react";

export type ComponentProps = Omit<BoxProps<"div">, "as" | "component" | "ref">;

export const Component = React.forwardRef<HTMLDivElement, ComponentProps>(
  function Component({ sx = [], ...props }, ref) {
    return (
      <Box
        {...props}
        component="div"
        ref={ref}
        sx={[{ color: "text.primary" }, ...(Array.isArray(sx) ? sx : [sx])]}
      />
    );
  },
);
