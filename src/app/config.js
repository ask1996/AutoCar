// Simulation constants shared by every other script.

// y position every AI car starts from. Distance driven is START_Y - y,
// because the cars travel towards negative y.
const START_Y=100;

// Size of every car, AI and traffic. Replays store only position and angle
// and rebuild the outline from these.
const CAR_WIDTH=30;
const CAR_HEIGHT=50;

// AI cars that make no forward progress for this many frames (about five
// seconds at 60 fps) are retired so the generation can end.
const STALL_FRAMES=300;

// Share of each generation copied unchanged into the next one by
// auto-evolve (at least one car).
const ELITE_FRACTION=0.05;

// Distance over which a ramped endless course goes from easy to hard.
const COURSE_RAMP_DISTANCE=8000;

// All-time best brains kept by auto-evolve, and how many of each
// generation's best are offered to it.
const HALL_OF_FAME_SIZE=5;
const HALL_OF_FAME_CANDIDATES=3;

// A generation ends after this many frames (one minute at 60 fps) even if
// cars are still driving. Without it a car that gets past all the traffic,
// or survives an endless course, would keep the generation going forever.
const MAX_GENERATION_FRAMES=3600;
