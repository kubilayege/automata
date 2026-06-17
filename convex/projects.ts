import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const list = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("projects")
      .withIndex("by_updated")
      .order("desc")
      .collect();
  },
});

export const get = query({
  args: { id: v.id("projects") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const projectId = await ctx.db.insert("projects", {
      name: args.name,
      description: args.description,
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.insert("diagrams", {
      projectId,
      nodes: [
        {
          id: "source-1",
          type: "source",
          label: "Gold Mine",
          position: { x: 100, y: 200 },
          resourceType: "gold",
          activationMode: "automatic",
        },
        {
          id: "pool-1",
          type: "pool",
          label: "Treasury",
          position: { x: 350, y: 200 },
          resourceType: "gold",
          activationMode: "automatic",
          initialValue: 10,
          capacity: 1000,
        },
        {
          id: "drain-1",
          type: "drain",
          label: "Shop",
          position: { x: 600, y: 200 },
          resourceType: "gold",
          activationMode: "automatic",
        },
      ],
      edges: [
        {
          id: "edge-1",
          source: "source-1",
          target: "pool-1",
          flowRate: 5,
          label: "5/s",
        },
        {
          id: "edge-2",
          source: "pool-1",
          target: "drain-1",
          flowRate: 2,
          label: "2/s",
        },
      ],
      updatedAt: now,
    });

    return projectId;
  },
});

export const update = mutation({
  args: {
    id: v.id("projects"),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args;
    const filtered = Object.fromEntries(
      Object.entries(updates).filter(([, v]) => v !== undefined),
    );
    await ctx.db.patch(id, { ...filtered, updatedAt: Date.now() });
  },
});

export const remove = mutation({
  args: { id: v.id("projects") },
  handler: async (ctx, args) => {
    const diagrams = await ctx.db
      .query("diagrams")
      .withIndex("by_project", (q) => q.eq("projectId", args.id))
      .collect();
    for (const diagram of diagrams) {
      await ctx.db.delete(diagram._id);
    }
    const runs = await ctx.db
      .query("simulationRuns")
      .withIndex("by_project", (q) => q.eq("projectId", args.id))
      .collect();
    for (const run of runs) {
      await ctx.db.delete(run._id);
    }
    await ctx.db.delete(args.id);
  },
});
