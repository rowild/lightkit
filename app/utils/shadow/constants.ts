/**
 * Every number of the Shadow Planner, in one place (spec 7.1).
 * No other file of the tool may carry a magic number of its own.
 */

/** Mean Earth radius, for curvature and bearings. */
export const EARTH_RADIUS_M = 6371008.8
/** The Web Mercator sphere. */
export const MERCATOR_RADIUS_M = 6378137
/** Terrestrial refraction coefficient. */
export const REFRACTION_K = 0.13
/** Half the sun's disc, in degrees. */
export const SUN_RADIUS_DEG = 0.267
/** SunCalc's sunrise altitude: at or below it the sun is down. */
export const SUN_DOWN_ALT_DEG = -0.833
/** Longer flat shadows are capped and read "over 2 km". */
export const MAX_FLAT_SHADOW_M = 2000
/** The height control, in metres. */
export const HEIGHT_MIN_M = 0
export const HEIGHT_MAX_M = 120
export const HEIGHT_DEFAULT_M = 2
/** Half the edge of the two height rings round the spot. */
export const NEAR_HALF_KM = 5
export const FAR_HALF_KM = 40
/** One horizon value per 0.5°. */
export const HORIZON_STEPS = 720
/** Below this a download needs no question. */
export const AUTO_LOAD_LIMIT_BYTES = 500000
/**
 * Shadow mask cells per edge, while dragging and at rest. Measured on
 * 2026-12-03 at CPU 4× slower: 128 → 97 ms (target 120), 384 → 760 ms
 * (target 800); 192 and 512 missed (plans/2026-12-03__shadow-planner/
 * measurements/phase-2-validation.md).
 */
export const MASK_SIZE_DRAG = 128
export const MASK_SIZE_REST = 384
/** The far ring's mask, only for the 3D view: coarser, the far ring is seen from far. */
export const MASK_SIZE_FAR = MASK_SIZE_REST / 2
