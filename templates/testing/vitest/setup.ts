import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// The template uses explicit Vitest imports, so RTL cannot discover a global afterEach.
afterEach(cleanup);
