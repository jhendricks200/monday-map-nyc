export interface PillAnchor {
  id: string;
  anchorX: number;
  anchorY: number;
  width: number;
  height: number;
  offset?: { dx: number; dy: number };
}

export interface PlacedPill {
  id: string;
  anchorX: number;
  anchorY: number;
  /** Top-left corner of the pill */
  x: number;
  y: number;
  width: number;
  height: number;
  side: "left" | "right";
  /** Point on the pill edge where the leader line attaches */
  attachX: number;
  attachY: number;
}

export interface LayoutOptions {
  viewportWidth: number;
  viewportHeight: number;
  topSafeMargin: number;
  bottomSafeMargin: number;
  sideMargin: number;
  verticalGap: number;
  horizontalClearance: number;
}

/**
 * Collision-free left/right column callout placer with vertical relaxation
 * and support for local curator drag-nudge offsets.
 *
 * Dynamically splits around the median anchor X so Manhattan + Brooklyn/LIC/Jersey City
 * points balance cleanly without breaking on a hardcoded Manhattan spine.
 */
export function computePillLayout(
  anchors: PillAnchor[],
  opts: LayoutOptions
): PlacedPill[] {
  if (anchors.length === 0) return [];

  const sortedByX = [...anchors].sort((a, b) => a.anchorX - b.anchorX);
  const medianX =
    sortedByX.length % 2 === 1
      ? sortedByX[Math.floor(sortedByX.length / 2)].anchorX
      : (sortedByX[sortedByX.length / 2 - 1].anchorX +
          sortedByX[sortedByX.length / 2].anchorX) /
        2;

  const leftItems: PillAnchor[] = [];
  const rightItems: PillAnchor[] = [];

  // Split into left and right columns while keeping balanced distribution
  for (const item of anchors) {
    if (item.anchorX < medianX) {
      leftItems.push(item);
    } else if (item.anchorX > medianX) {
      rightItems.push(item);
    } else if (leftItems.length <= rightItems.length) {
      leftItems.push(item);
    } else {
      rightItems.push(item);
    }
  }

  const placeColumn = (
    items: PillAnchor[],
    side: "left" | "right"
  ): PlacedPill[] => {
    if (items.length === 0) return [];

    // Sort top-to-bottom by anchorY to minimize leader-line crossings
    const ordered = [...items].sort((a, b) => a.anchorY - b.anchorY);

    // Initialize vertical centers at anchorY clamped inside safe bounds
    const minY = opts.topSafeMargin;
    const maxY = opts.viewportHeight - opts.bottomSafeMargin;

    const ys = ordered.map((item) =>
      Math.max(minY, Math.min(maxY - item.height, item.anchorY - item.height / 2))
    );

    // Forward push-down pass
    for (let i = 1; i < ordered.length; i++) {
      const prevBottom = ys[i - 1] + ordered[i - 1].height + opts.verticalGap;
      if (ys[i] < prevBottom) {
        ys[i] = prevBottom;
      }
    }

    // Backward push-up pass if bottom overflowed
    const lastIdx = ordered.length - 1;
    if (ys[lastIdx] + ordered[lastIdx].height > maxY) {
      ys[lastIdx] = maxY - ordered[lastIdx].height;
      for (let i = lastIdx - 1; i >= 0; i--) {
        const nextTop = ys[i + 1] - opts.verticalGap - ordered[i].height;
        if (ys[i] > nextTop) {
          ys[i] = nextTop;
        }
      }
    }

    // Final gentle clamp to top margin
    if (ys[0] < minY) {
      ys[0] = minY;
      for (let i = 1; i < ordered.length; i++) {
        const prevBottom = ys[i - 1] + ordered[i - 1].height + opts.verticalGap;
        if (ys[i] < prevBottom) {
          ys[i] = prevBottom;
        }
      }
    }

    return ordered.map((item, idx) => {
      const baseY = ys[idx];
      let baseX: number;

      if (side === "left") {
        const idealRight = item.anchorX - opts.horizontalClearance;
        baseX = Math.max(
          opts.sideMargin,
          Math.min(
            opts.viewportWidth * 0.44 - item.width,
            idealRight - item.width
          )
        );
      } else {
        const idealLeft = item.anchorX + opts.horizontalClearance;
        baseX = Math.min(
          opts.viewportWidth - opts.sideMargin - item.width,
          Math.max(opts.viewportWidth * 0.56, idealLeft)
        );
      }

      const dx = item.offset?.dx ?? 0;
      const dy = item.offset?.dy ?? 0;
      const finalX = Math.max(
        12,
        Math.min(opts.viewportWidth - item.width - 12, baseX + dx)
      );
      const finalY = Math.max(
        12,
        Math.min(opts.viewportHeight - item.height - 12, baseY + dy)
      );

      // Attach leader line to whichever edge faces the anchor
      const pillCenterX = finalX + item.width / 2;
      const attachX =
        item.anchorX >= pillCenterX ? finalX + item.width : finalX;
      const attachY = finalY + item.height / 2;

      return {
        id: item.id,
        anchorX: item.anchorX,
        anchorY: item.anchorY,
        x: finalX,
        y: finalY,
        width: item.width,
        height: item.height,
        side,
        attachX,
        attachY,
      };
    });
  };

  return [
    ...placeColumn(leftItems, "left"),
    ...placeColumn(rightItems, "right"),
  ];
}
