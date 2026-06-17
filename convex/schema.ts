import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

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
  gateType: v.optional(
    v.union(
      v.literal("deterministic"),
      v.literal("probability"),
      v.literal("condition"),
    ),
  ),
  gateWeights: v.optional(v.array(v.number())),
  tradeRate: v.optional(v.number()),
});

const diagramEdgeValidator = v.object({
  id: v.string(),
  source: v.string(),
  target: v.string(),
  flowRate: v.number(),
  label: v.optional(v.string()),
  probability: v.optional(v.number()),
  condition: v.optional(v.string()),
});

export default defineSchema({
  projects: defineTable({
    name: v.string(),
    description: v.optional(v.string()),
    updatedAt: v.number(),
    createdAt: v.number(),
  }).index("by_updated", ["updatedAt"]),

  diagrams: defineTable({
    projectId: v.id("projects"),
    nodes: v.array(diagramNodeValidator),
    edges: v.array(diagramEdgeValidator),
    updatedAt: v.number(),
  }).index("by_project", ["projectId"]),

  // A saved snapshot of one simulation run: the value of each tracked node at
  // every step. Runs are immutable once written, so storing the per-node value
  // arrays inline keeps the whole snapshot in a single document.
  simulationRuns: defineTable({
    projectId: v.id("projects"),
    name: v.string(),
    totalSteps: v.number(),
    series: v.array(
      v.object({
        nodeId: v.string(),
        label: v.string(),
        values: v.array(v.number()),
      }),
    ),
    createdAt: v.number(),
  }).index("by_project", ["projectId"]),
});
