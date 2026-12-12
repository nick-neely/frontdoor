// Place the cat closer along each sightline. Its silhouette still matches
// the print, but the entire panel now swings behind it, including the tail.
export const CAT_DEPTH_SCALE = 0.8;

function limit(value: number) {
  return Math.min(1, Math.max(-0.7, value));
}

export function previewPose(
  grip: { opened: number; look: number },
  distance: number,
  width: number
) {
  const pull = distance / (0.26 * width);
  return {
    look: limit(grip.look / 0.126 + pull) * 0.126,
    opened: limit(grip.opened + pull),
  };
}

export function hingeAngle(opening: number) {
  return 1.11 + opening * 1.14;
}
