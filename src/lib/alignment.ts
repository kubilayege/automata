/**
 * Figma-style alignment guides. Given the box being dragged and the other
 * boxes on the canvas, find the nearest edge/center alignment on each axis
 * within a threshold, returning the snapped coordinate and the guide lines to
 * draw. All coordinates are in flow (canvas) space.
 */

export type NodeBox = { id: string; x: number; y: number; w: number; h: number };

export type AlignmentResult = {
  /** Snapped top-left x, or null when no alignment was found on this axis. */
  x: number | null;
  /** Snapped top-left y, or null when no alignment was found on this axis. */
  y: number | null;
  /** Vertical guide line x-positions (flow space). */
  guidesX: number[];
  /** Horizontal guide line y-positions (flow space). */
  guidesY: number[];
};

// Anchor offsets relative to a box's top-left: start edge, center, end edge.
function anchorsX(b: NodeBox): number[] {
  return [b.x, b.x + b.w / 2, b.x + b.w];
}
function anchorsY(b: NodeBox): number[] {
  return [b.y, b.y + b.h / 2, b.y + b.h];
}

function bestSnap(
  draggedAnchors: number[],
  others: NodeBox[],
  pickAnchors: (b: NodeBox) => number[],
): { offset: number; guide: number } | null {
  let best: { dist: number; offset: number; guide: number } | null = null;
  // offset[i] is how far anchor i sits from the box's top-left.
  draggedAnchors.forEach((da, i) => {
    for (const other of others) {
      for (const oa of pickAnchors(other)) {
        const dist = Math.abs(da - oa);
        if (best === null || dist < best.dist) {
          best = { dist, offset: i, guide: oa };
        }
      }
    }
  });
  return best;
}

export function computeAlignment(
  dragged: NodeBox,
  others: NodeBox[],
  threshold: number,
): AlignmentResult {
  const result: AlignmentResult = { x: null, y: null, guidesX: [], guidesY: [] };
  if (others.length === 0) return result;

  const dxAnchors = anchorsX(dragged); // [left, centerX, right]
  const offsetsX = [0, dragged.w / 2, dragged.w];
  const snapX = bestSnap(dxAnchors, others, anchorsX);
  if (snapX && Math.abs(dxAnchors[snapX.offset] - snapX.guide) <= threshold) {
    result.x = snapX.guide - offsetsX[snapX.offset];
    result.guidesX.push(snapX.guide);
  }

  const dyAnchors = anchorsY(dragged); // [top, centerY, bottom]
  const offsetsY = [0, dragged.h / 2, dragged.h];
  const snapY = bestSnap(dyAnchors, others, anchorsY);
  if (snapY && Math.abs(dyAnchors[snapY.offset] - snapY.guide) <= threshold) {
    result.y = snapY.guide - offsetsY[snapY.offset];
    result.guidesY.push(snapY.guide);
  }

  return result;
}
