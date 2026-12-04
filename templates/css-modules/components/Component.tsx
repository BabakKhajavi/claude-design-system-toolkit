import * as React from "react";
import styles from "./Component.module.css";

export type ComponentProps = React.ComponentPropsWithoutRef<"div">;

export const Component = React.forwardRef<HTMLDivElement, ComponentProps>(
  function Component({ className, ...props }, ref) {
    const classes = className ? `${styles.root} ${className}` : styles.root;
    return <div {...props} ref={ref} className={classes} />;
  },
);
