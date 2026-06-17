import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const trackedSeriesValidator = v.object({
  nodeId: v.string(),
  label: v.string(),
  values: v.array(v.number()),
});

// Newest runs first. Bounded so the chart panel never loads an unbounded list.
export const listByProject = query({
  args: { projectId: v.id("projects") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("simulationRuns")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .order("desc")
      .take(50);
  },
});

export const save = mutation({
  args: {
    projectId: v.id("projects"),
    name: v.string(),
    totalSteps: v.number(),
    series: v.array(trackedSeriesValidator),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("simulationRuns", {
      projectId: args.projectId,
      name: args.name,
      totalSteps: args.totalSteps,
      series: args.series,
      createdAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: { id: v.id("simulationRuns") },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});
