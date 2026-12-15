// Boss per mission key.
import { Warden } from './warden.js';
import { Borer } from './borer.js';
import { Frigate } from './frigate.js';
import { Arachnid } from './arachnid.js';
import { Icebreaker } from './icebreaker.js';
import { Stormray } from './stormray.js';
import { Conductor } from './conductor.js';

const BOSSES = {
    river: Warden, desert: Borer, orbit: Frigate, city: Arachnid,
    frost: Icebreaker, tempest: Stormray, caldera: Conductor
};

export function createBoss(key, stage, def) {
    const Type = BOSSES[key] ?? Warden;
    return new Type(stage, def);
}
