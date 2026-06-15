import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const diagramNodeValidator = v.object({
  id: v.string(),
  type: v.union(
    v.literal("source"),
    v.literal("pool"),
    v.literal("drain"),
    v.literal("converter"),
    v.literal("gate"),
    v.literal("trader"),
  ),
  label: v.string(),
  position: v.object({ x: v.number(), y: v.number() }),
  resourceType: v.string(),
  activationMode: v.union(
    v.literal("automatic"),
    v.literal("passive"),
    v.literal("interactive"),
    v.literal("once"),
  ),
  initialValue: v.optional(v.number()),
  capacity: v.optional(v.number()),
  outputResourceType: v.optional(v.string()),
  conversionRatio: v.optional(v.number()),
  gateWeights: v.optional(v.array(v.number())),
  tradeRate: v.optional(v.number()),
});

const diagramEdgeValidator = v.object({
  id: v.string(),
  source: v.string(),
  target: v.string(),
  flowRate: v.number(),
  label: v.optional(v.string()),
});

export const getByProject = query({
  args: { projectId: v.id("projects") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("diagrams")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .first();
  },
});

export const save = mutation({
  args: {
    projectId: v.id("projects"),
    nodes: v.array(diagramNodeValidator),
    edges: v.array(diagramEdgeValidator),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existing = await ctx.db
      .query("diagrams")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        nodes: args.nodes,
        edges: args.edges,
        updatedAt: now,
      });
      await ctx.db.patch(args.projectId, { updatedAt: now });
      return existing._id;
    }

    const id = await ctx.db.insert("diagrams", {
      projectId: args.projectId,
      nodes: args.nodes,
      edges: args.edges,
      updatedAt: now,
    });
    await ctx.db.patch(args.projectId, { updatedAt: now });
    return id;
  },
});
