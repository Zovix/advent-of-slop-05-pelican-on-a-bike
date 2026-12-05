// The shape of the world in scene units. The scene is drawn in a 1280 by 720 box and scaled to the window, so every
// number here is in that box: x grows to the right, y grows downwards, and the bike rides along the road near the
// bottom.

/** Width and height of the drawing box. */
export const SCENE_W = 1280;
export const SCENE_H = 720;

/** Where the sky ends and the far hills begin. */
export const HILLS_Y = 318;

/** The footings of the houses. The snowy walk runs from here down to the kerb. */
export const HOUSE_BASE = 430;

/** The kerb, and below it the road. */
export const KERB_Y = 486;
export const ROAD_BOT = 668;

/** Where a thrown present comes to rest, on the walk in front of a door. */
export const LAND_Y = 464;

/** Where the tyres meet the road, and the screen x the bike holds. */
export const WHEEL_Y = 638;
export const RIDER_X = 300;

/** Distance between house centres along the street. */
export const HOUSE_GAP = 430;

/** How far the road is walked per second at the start of a street, and how much each street adds. */
export const SPEED_FIRST = 210;
export const SPEED_STEP = 34;

/** The throw: a fixed speed, an angle you choose, and gravity. Tuned for a flight of about half a second and a
 * landing between roughly 290 and 550 scene units in front of the bike. */
export const THROW_SPEED = 1400;
export const THROW_MIN_DEG = 30;
export const THROW_MAX_DEG = 76;
export const GRAVITY = 3600;

/** A street ends when this many presents are on the doorsteps, or the clock runs out. */
export const QUOTA_FIRST = 5;
export const QUOTA_STEP = 2;
export const CLOCK_FIRST = 70;
export const CLOCK_STEP = 6;