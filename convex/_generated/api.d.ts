/* eslint-disable */
import type { ApiFromModules } from "convex/server";
import type * as diagrams from "../diagrams.js";
import type * as projects from "../projects.js";

declare const fullApi: ApiFromModules<{
  diagrams: typeof diagrams;
  projects: typeof projects;
}>;

export declare const api: typeof fullApi;
