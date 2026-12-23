// VectorWings offline inside the page – for app shells without a native offline side (the iOS app, MatGame ios/MatGameShell).
// The JS twin of VectorWings.Local.VectorWingsLocal: the same hub methods, the same API and the same saved profile, the room is the
// LoopbackRoom (the JS copy of Room.cs). The MatGame SDK runs it through LocalTransport({ game, page }) (sdk/js/local.js).
import { LEVELS } from '../level.js';
import { LoopbackRoom } from './loopback.js';

export const AVATARS = ['mira', 'brakk', 'sola', 'pip', 'rico', 'penny', 'bo', 'nima'];
const MODES = ['Campaign', 'Battle', 'Timed'];
const CODE = 'LOKAL';

/** Levels.Unlocked: every cleared chapter, the first one not cleared yet and the granted ones. */
export function unlocked(cleared, granted = []) {
    const count = LEVELS.missions.length;
    const open = new Set(cleared.filter(m => m >= 0 && m < count));
    for (let i = 0; i < count; i++) {
        if (!open.has(i)) { open.add(i); break; }
    }
    for (const m of granted) if (m >= 0 && m < count) open.add(m);
    return [...open].sort((a, b) => a - b);
}

/** PilotProfile.Clean: a call sign of at most 20 printable characters (fallback when empty), a known portrait, ship 0–2. */
export function cleanPilot(callsign, avatar, ship, fallback) {
    // eslint-disable-next-line no-control-regex
    let name = String(callsign ?? '').replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim();
    if (name.length > 20) name = name.slice(0, 20).trim();
    if (!name) name = String(fallback ?? '').trim() || 'Pilot';
    const n = Number.isInteger(ship) ? ship : 0;
    return { callsign: name, avatar: AVATARS.includes(avatar) ? avatar : AVATARS[0], ship: Math.min(2, Math.max(0, n)) };
}

/** VectorWingsLocal.Record: one finished match in the profile. */
export function record(progress, frame) {
    const campaign = frame.mode === 'Campaign';
    const mission = frame.mission;
    const score = frame.pilots.length ? Math.max(...frame.pilots.map(p => p.score)) : 0;
    const def = campaign ? LEVELS.missions[mission] : null;
    const medal = !!def && frame.success === true && frame.pilots.reduce((sum, p) => sum + p.hits, 0) >= def.medal;
    const cleared = campaign && frame.success === true ? [...new Set([...progress.cleared, mission])].sort((a, b) => a - b) : progress.cleared;
    let best = progress.best;
    if (campaign) {
        const before = progress.best.find(pair => pair[0] === mission)?.[1] ?? 0;
        best = [...progress.best.filter(pair => pair[0] !== mission), [mission, Math.max(score, before)]];
    }
    const medals = medal ? [...new Set([...progress.medals, mission])].sort((a, b) => a - b) : progress.medals;
    return { matches: progress.matches + 1, cleared, bestScore: Math.max(progress.bestScore, score), best, medals, pilot: progress.pilot };
}

function normalize(saved) {
    return {
        matches: saved?.matches ?? 0,
        cleared: Array.isArray(saved?.cleared) ? saved.cleared : [],
        bestScore: saved?.bestScore ?? 0,
        best: Array.isArray(saved?.best) ? saved.best : [],
        medals: Array.isArray(saved?.medals) ? saved.medals : [],
        pilot: saved?.pilot ?? null,
    };
}

export class VectorWingsPageLocal {
    async start(host) {
        this.host = host;
        this.progress = normalize(await host.data.load(null));
        this.lobby = null;
        this.room = null;
    }

    view() {
        const p = this.progress;
        return {
            matches: p.matches, missions: p.cleared.length, bestScore: p.bestScore, cleared: p.cleared,
            best: Object.fromEntries(p.best.map(([mission, score]) => [String(mission), score])), medals: p.medals, pilot: p.pilot,
            granted: [], unlocked: unlocked(p.cleared, []),
        };
    }

    async request(method, path, body) {
        if (method === 'PUT' && path === '/profile' && body) {
            this.progress = { ...this.progress, pilot: cleanPilot(body.callsign, body.avatar, body.ship, this.host.playerName) };
            await this.save();
            return { status: 200, body: this.view() };
        }
        if (method === 'GET' && path === '/progress') return { status: 200, body: this.view() };
        return { status: 404, body: { error: 'Unbekannte Route.' } };
    }

    invoke(method, args) {
        switch (method) {
            case 'List': return [];
            case 'Create': return this.create(args[0], args[1], args[3] ?? 0, args[4], args[5]);
            case 'Ship': return this.ship(args[0]);
            case 'Start': return this.begin();
            case 'Report': this.room?.report(args[0]); return null;
            case 'Pause': this.room?.pause(args[0] === true); return null;
            case 'Leave': this.leave(); return null;
            case 'Join': throw new Error('Offline gibt es keine anderen Partien.');
            default: throw new Error('Unbekannter Befehl.');
        }
    }

    create(mode, mission, ship, avatar, callsign) {
        if (!MODES.includes(mode) || (mode === 'Campaign' && !(mission >= 0 && mission < LEVELS.missions.length)))
            throw new Error('Dieser Spielmodus oder diese Mission ist unbekannt.');
        if (mode === 'Campaign' && !unlocked(this.progress.cleared, []).includes(mission))
            throw new Error('Diese Mission ist noch gesperrt.');
        this.leave();
        const pilot = cleanPilot(callsign, avatar, ship, this.progress.pilot?.callsign ?? this.host.playerName);
        this.lobby = { mode, mission: mode === 'Campaign' ? mission : -1, name: pilot.callsign, avatar: pilot.avatar, ship: pilot.ship };
        return this.seat();
    }

    ship(ship) {
        if (!this.lobby) throw new Error('Unbekannter Befehl.');
        if (!this.room) this.lobby.ship = Math.min(2, Math.max(0, Number.isInteger(ship) ? ship : 0));
        return this.seat();
    }

    begin() {
        if (!this.lobby) throw new Error('Unbekannter Befehl.');
        if (!this.room) {
            const { mode, mission, name, avatar, ship } = this.lobby;
            const room = this.room = new LoopbackRoom({ mode, mission: Math.max(0, mission), name, avatar, ship, bots: true });
            room.on(frame => this.frame(room, frame));
        }
        return this.seat();
    }

    frame(room, frame) {
        if (room !== this.room) return;
        this.host.emit('Frame', { slot: 0, frame });
        if (frame.state !== 'Finished') return;
        this.progress = record(this.progress, frame);
        this.room = null;
        this.lobby = null;
        void this.save();
    }

    leave() {
        this.room?.dispose();
        this.room = null;
        this.lobby = null;
    }

    /** The answer of Create/Ship/Start: { slot, frame } – the lobby before the start, then the room's own frame. */
    seat() {
        if (this.room) return { slot: 0, frame: this.room.frame() };
        const { mode, mission, name, avatar, ship } = this.lobby;
        return {
            slot: 0,
            frame: {
                code: CODE, state: 'Lobby', mode, mission, phase: 'lobby', time: 0, leader: 0, driver: 0, humans: 1,
                pilots: [{ slot: 0, name, bot: false, ai: false, connected: true, ship, avatar, st: [0, 0, 0, 0, 0, 0, 0, 0], shield: 0, maxShield: 0,
                    lives: 3, bombs: 0, laser: 1, cores: 0, score: 0, hits: 0, alive: true, out: false, invuln: false }],
                kills: [], dead: null, hurt: [], taken: [], boss: null, events: [], success: null, winners: [],
            },
        };
    }

    async save() {
        try {
            await this.host.data.save(this.progress);
        } catch (error) {
            this.host.log(`Profil: ${error.message}`);
        }
    }

    dispose() {
        this.leave();
    }
}
