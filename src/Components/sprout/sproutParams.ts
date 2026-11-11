// Sprout's numbers the app needs. The sprouting itself is pre-rendered to video by
// scripts/render_sprout.py (timings, bend and polish live there); these must match it.
import params from "../../../assets/sprout/grow/animation_params.json";

const TL = params.timeline_seconds;

export const EYES_OPEN_FROM = TL.eyes_open_from; // 2.2 s: the speech bubble pops in here

// What the videos show, in layer-canvas px (the layer PNGs are 774 × 1216).
// Matches X0 / SPAN / Y0 in render_sprout.py.
export const VIDEO_X0 = -264; // canvas x at the video's left edge
export const VIDEO_SPAN = 1464; // canvas px across the video
export const VIDEO_Y0 = -130; // canvas y at the video's top edge (headroom for the overshoot)
export const VIDEO_ASPECT = 1098 / 1010; // video width / height
export const CANVAS_H = params.layerSize[1];
export const POT_BOTTOM = 1202; // lowest painted pixel of the pot
export const ROOT_X = params.root_point_px[0]; // Sprout's base, for pointing the bubble's tail
