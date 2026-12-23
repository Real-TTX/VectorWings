// Sound of VectorWings without audio files. Everything is made in code: audio/effects.js (the sounds of the flight), audio/voice.js (the squadron on the radio),
// audio/songs.js (the music) with audio/player.js, which follows the flight. This is the part that talks to the browser.
import { EFFECTS, EFFECT_RATE, renderEffect } from './audio/effects.js';
import { Player, songOf } from './audio/player.js';
import { speak, VOICE_RATE } from './audio/voice.js';

/** The theme of every boss: machines, creatures and the conductor with his waltz. */
const BOSS_THEMES = { river: 'machine', orbit: 'machine', frost: 'machine', desert: 'beast', city: 'beast', tempest: 'beast', caldera: 'conductor' };
/** Sounds that come so often that they would drill into the ear with one and the same pitch. */
const LOOSE = new Set(['laser', 'twin', 'hyper', 'enemy', 'hit', 'armor', 'explode', 'explodeBig', 'missile', 'damage']);
const stored = (key, fallback) => { const value = localStorage.getItem('vectorwings.' + key); return value === null ? fallback : Number(value); };

export class Audio {
    constructor() {
        this.context = null;
        this.buffers = new Map();
        this.volume = stored('volume', .7);
        this.musicVolume = stored('music', .55);
        this.voiceVolume = stored('voice', .8);
        this.muted = localStorage.getItem('vectorwings.muted') === '1';
        this.pending = null;
        this.lastPlayed = new Map();
        this.playing = 0;
        this.voice = null;
    }

    /** Starts the sound, after the first touch or key, and again whenever it stopped. */
    unlock() {
        if (!this.context) {
            const Context = window.AudioContext || window.webkitAudioContext;
            if (!Context) return;
            this.connect(new Context());
            this.updateVolume();
            if (this.pending) { this.player.play(this.pending); this.pending = null; }
        }
        // iOS calls it 'interrupted' after a phone call or in the background, and refuses while the call lasts: the next touch tries again
        if (this.context.state !== 'running') void this.context.resume().catch(() => {});
    }

    connect(ctx) {
        this.context = ctx;
        this.master = ctx.createGain();
        // a boss, four ships and the music together stay below the limit
        const limit = ctx.createDynamicsCompressor();
        limit.threshold.value = -11;
        limit.knee.value = 8;
        limit.ratio.value = 7;
        limit.attack.value = .003;
        limit.release.value = .16;
        this.master.connect(limit).connect(ctx.destination);
        this.sfx = ctx.createGain();
        this.sfx.connect(this.master);
        this.voiceGain = ctx.createGain();
        this.voiceGain.connect(this.master);
        this.musicGain = ctx.createGain();
        // the music steps back while somebody talks
        this.duck = ctx.createGain();
        this.musicGain.connect(this.duck).connect(this.master);
        this.player = new Player(ctx, this.musicGain);
    }

    /** A paused film keeps the sound still. */
    pause(on) {
        if (on) void this.context?.suspend().catch(() => {});
        else if (this.context) this.unlock();
    }

    updateVolume() {
        if (!this.context) return;
        this.master.gain.value = this.muted ? 0 : 1;
        this.sfx.gain.value = this.volume * .8;
        this.voiceGain.gain.value = this.voiceVolume * 1.25;
        this.musicGain.gain.value = this.musicVolume * .95;
        localStorage.setItem('vectorwings.volume', String(this.volume));
        localStorage.setItem('vectorwings.music', String(this.musicVolume));
        localStorage.setItem('vectorwings.voice', String(this.voiceVolume));
        localStorage.setItem('vectorwings.muted', this.muted ? '1' : '0');
    }

    /** level 0–1, pan -1 (left) to 1. */
    play(name, level = 1, pan = 0) {
        const ctx = this.context;
        if (!ctx || this.muted || !EFFECTS[name] || this.playing > 26) return;
        const now = ctx.currentTime;
        if (now - (this.lastPlayed.get(name) ?? -1) < .035) return;
        this.lastPlayed.set(name, now);
        const source = ctx.createBufferSource();
        source.buffer = this.buffer(name, EFFECT_RATE, () => renderEffect(name));
        if (LOOSE.has(name)) source.playbackRate.value = .95 + Math.random() * .1;
        const gain = ctx.createGain();
        gain.gain.value = level;
        source.connect(gain);
        if ((name === 'pass' || Math.abs(pan) > .04) && ctx.createStereoPanner) {
            const place = ctx.createStereoPanner();
            if (name === 'pass') {
                place.pan.setValueAtTime(-.85, now);
                place.pan.linearRampToValueAtTime(.85, now + .95);
            } else place.pan.value = Math.max(-.8, Math.min(.8, pan));
            gain.connect(place).connect(this.sfx);
        } else gain.connect(this.sfx);
        this.playing++;
        source.onended = () => { this.playing--; };
        source.start();
    }

    buffer(key, rate, render) {
        let buffer = this.buffers.get(key);
        if (!buffer) {
            const pcm = render();
            buffer = this.context.createBuffer(1, pcm.length, rate);
            buffer.copyToChannel(pcm, 0);
            this.buffers.set(key, buffer);
        }
        return buffer;
    }

    // ─── Music ──────────────────────────────────────────────────────────────────────

    /** 'stage' and 'boss' follow the world (key), everything else is the name of a song. */
    music(name, key) {
        const track = name === 'stage' ? (songOf(key) ? key : 'river') : name === 'boss' ? BOSS_THEMES[key] ?? 'machine' : name;
        if (!this.context) { this.pending = track; return; }
        this.player.play(track, { fade: name === 'boss' || name === 'warning' ? .5 : .3 });
    }

    /** What comes in this flight: rendered in the first seconds, so nothing halts when the boss appears. */
    prepare(key) {
        this.player?.prepare('warning', BOSS_THEMES[key] ?? 'machine', 'clear', 'failed');
    }

    /** heat: enemies around (0–1), danger: how empty the shield is (0–1), pull: tempo of a boss in his last phase. */
    mood(mood) { this.player?.mood(mood); }

    stopMusic() { this.pending = null; this.player?.stop(); }

    // ─── Voices ─────────────────────────────────────────────────────────────────────

    /** Somebody says a line. Returns { syllables, duration } for the face, also when nothing can be heard. */
    speak(speaker, text, { mood = 'calm', seconds = null, radio = true, delay = 0 } = {}) {
        const { pcm, syllables, duration } = speak(speaker, text, { mood, seconds, radio });
        this.hush();
        const ctx = this.context;
        if (ctx && !this.muted && this.voiceVolume > 0 && ctx.state === 'running') {
            const buffer = ctx.createBuffer(1, pcm.length, VOICE_RATE);
            buffer.copyToChannel(pcm, 0);
            const source = ctx.createBufferSource(), gain = ctx.createGain();
            source.buffer = buffer;
            source.connect(gain).connect(this.voiceGain);
            const now = ctx.currentTime + delay;
            source.start(now);
            this.duck.gain.cancelScheduledValues(ctx.currentTime);
            this.duck.gain.setTargetAtTime(.6, now, .06);
            this.duck.gain.setTargetAtTime(1, now + duration, .22);
            const voice = this.voice = { source, gain };
            source.onended = () => { if (this.voice === voice) this.voice = null; };
        }
        return { syllables, duration };
    }

    /** Whoever talks stops: the next one is more important, or the film goes on. */
    hush() {
        if (!this.voice) return;
        const { source, gain } = this.voice, now = this.context.currentTime;
        this.voice = null;
        gain.gain.setTargetAtTime(0, now, .015);
        source.stop(now + .08);
        this.duck.gain.cancelScheduledValues(now);
        this.duck.gain.setTargetAtTime(1, now, .15);
    }

    /** Engine drone: state 0 cruise, 1 boost, -1 brake, null silent. */
    engine(state) {
        const ctx = this.context;
        if (!ctx) return;
        if (!this.engineOsc) {
            const osc = this.engineOsc = ctx.createOscillator();
            osc.type = 'sawtooth';
            const noise = ctx.createBufferSource();
            const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
            noise.buffer = buffer;
            noise.loop = true;
            const filter = this.engineFilter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            const gain = this.engineGain = ctx.createGain();
            gain.gain.value = 0;
            const noiseGain = ctx.createGain();
            noiseGain.gain.value = .5;
            osc.connect(filter);
            noise.connect(noiseGain).connect(filter);
            filter.connect(gain).connect(this.sfx);
            osc.start();
            noise.start();
        }
        const now = ctx.currentTime;
        const level = state === null ? 0 : state > 0 ? .09 : .05;
        this.engineGain.gain.setTargetAtTime(level, now, .15);
        this.engineOsc.frequency.setTargetAtTime(state > 0 ? 92 : state < 0 ? 48 : 64, now, .2);
        this.engineFilter.frequency.setTargetAtTime(state > 0 ? 1400 : state < 0 ? 380 : 650, now, .2);
    }
}
