import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { PointLight } from '@babylonjs/core/Lights/pointLight.js';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
import { CREW } from '../hud.js';
import { THEMES } from '../worlds/themes.js';
import { CrewMember } from './crew.js';
import { Bridge } from './bridge.js';
import { Space } from './space.js';
import { Projection } from './projection.js';
import { FILMS } from './script.js';

const $ = id => document.getElementById(id);
const { min, max, sin, cos, PI } = Math;
const v = (...args) => new Vector3(...args);
const rgb = hex => Color3.FromHexString(hex);
const clamp = x => max(0, min(1, x));
const smooth = x => (x = clamp(x), x * x * (3 - 2 * x));
const stations = { brakk: -2.4, mira: -.78, pip: .78, sola: 2.4 };
const colors = { mira: '#ffac57', pip: '#60f2ff', brakk: '#b3caff', sola: '#ffe172', echo: '#ff696c', nico: '#ffda86' };
const close = key => Object.hasOwn(stations, key) || key === 'command';
// The colour reflected from the world outside changes after each jump.
const bounce = ['#76acff','#8dbeff','#ff965c','#bcc7ff','#e57cff','#70e7ff','#66ffce','#ff9952'];
const theme = {
    ...THEMES.space,
    sun: { ...THEMES.space.sun, dir: [-.55,.72,-.74], intensity: .96 },
    hemi: { sky: '#b5c8ff', ground: '#493b6b', intensity: .75 },
    fog: { color: '#070c1e', density: 0 }, contrast: 1.08
};

// The consonants are silent. Punctuation adds a breath to the same timing
// track that drives the jaw, the head accents and the synthesized syllables.
function speech(shot) {
    if (!shot.speaker) return [];
    const sounds = shot.line.toLowerCase().replaceAll('ä','e').replaceAll('ö','o').replaceAll('ü','u')
        .match(/[aeiou]+|[.,?!…]+/g) ?? [];
    const beats = [];
    let count = 0;
    for (const token of sounds) {
        if (/[aeiou]/.test(token)) beats.push({ vowel: token[0], at: count });
        count += token === '…' ? 2 : 1;
    }
    const step = (shot.seconds - .54) / count;
    return beats.map(({vowel, at}) => ({ vowel, at: .26 + step*at, length: min(.21,step) }));
}

export class Movie {
    constructor(stage, audio, index, design) {
        this.stage = stage;
        this.audio = audio;
        this.index = index;
        this.script = FILMS[index];
        this.time = 0;
        this.paused = false;
        this.duration = this.script.shots.reduce((t,s) => t + s.seconds, 0);
        this.minZ = stage.camera.minZ;
        stage.camera.minZ = .055;
        stage.setTheme(theme);
        stage.shake = stage.flash = 0;
        stage.setAberration(0);
        this.space = new Space(stage, index, this.script, design);
        this.bridge = new Bridge(stage);
        this.projection = new Projection(stage, this.script.projection);
        this.projection.root.parent = this.bridge.root;
        this.crew = Object.entries(stations).map(([key,x],i) => {
            const pilot = new CrewMember(stage, key);
            pilot.root.parent = this.bridge.root;
            pilot.root.position.set(x, 0, Math.abs(x) > 2 ? -.3 : 0);
            return { key, x, i, pilot, look: -x*.1, tilt: 0 };
        });
        this.rim = new DirectionalLight('window', v(-.7,-.4,-1), stage.scene);
        this.rim.diffuse = rgb(bounce[index]);
        this.stage.hemi.groundColor = Color3.Lerp(rgb('#33264d'), this.rim.diffuse, .15);
        this.light = new PointLight('reflected-display', v(0,1,-1.2), stage.scene);
        this.light.range = 3.8;
        this.light.specular = rgb('#92caff');
        this.alarm = 0;

        $('cinema').hidden = false;
        $('film-place').textContent = this.script.place;
        $('film-name').textContent = index ? this.script.title : 'Prolog';
        $('film-logo').textContent = index ? 'ENDE' : 'VECTOR WINGS';
        $('film-sub').textContent = index ? 'Alle zwölf Fähren sind in Sicherheit' : this.script.title;
        this.pause(false);
        audio.music(this.script.music);
        this.tick(0);
    }

    pause(paused) {
        this.paused = paused;
        $('film-pause').textContent = paused ? '▶ Weiter' : 'Ⅱ Pause';
        $('film-pause').setAttribute('aria-pressed', String(paused));
        if (paused) void this.audio.context?.suspend();
        else if (this.audio.context?.state === 'suspended') this.audio.unlock();
    }

    cut(shot) {
        this.shot = shot;
        this.beats = speech(shot);
        this.nextBeat = this.railHits = 0;
        if (shot.cue && shot.cue !== 'rails') this.audio.play(shot.cue, .65);
        $('film-caption').hidden = !shot.line;
        $('film-title').hidden = !!shot.line;
        $('film-speaker').textContent = CREW[shot.speaker]?.name ?? ({ echo: 'Miras Stimme', nico: 'Nico' })[shot.speaker] ?? '';
        $('film-speaker').style.color = colors[shot.speaker] || '';
        $('film-line').textContent = shot.line || '';
    }

    tick(dt) {
        if (this.paused) return false;
        this.time += dt;
        if (this.time >= this.duration) return true;
        let s = this.time, i = 0;
        const shots = this.script.shots;
        while (i < shots.length - 1 && s >= shots[i].seconds) s -= shots[i++].seconds;
        const shot = shots[i], { camera, speaker, seconds, mood } = shot;
        if (this.shot !== shot) this.cut(shot);
        const u = s / seconds, t = this.time;
        if (shot.cue === 'rails' && this.railHits < 3 && s > .2 + this.railHits*.25) {
            this.audio.play('ping', .6);
            this.railHits++;
        }
        let talk = 0;
        while (this.beats[this.nextBeat]?.at <= s) {
            const beat = this.beats[this.nextBeat++];
            if (s - beat.at < .11) this.audio.syllable(speaker, beat.vowel);
        }
        const beat = this.beats[this.nextBeat-1];
        if (beat) talk = sin(PI*clamp((s - beat.at) / beat.length)) * (.78 + .22*cos(this.nextBeat*3));

        const outside = this.space.frame(camera, u, t);
        this.bridge.root.setEnabled(!outside);
        this.light.setEnabled(!outside);
        this.rim.intensity = outside ? .65 : .88;
        this.stage.sun.intensity = outside ? 1.06 : .93;
        const signal = shot.cue === 'signal';
        const alert = signal || speaker === 'echo' ? 1 : mood === 'angry' ? .68 : mood === 'concerned' ? .38 : 0;
        this.alarm += (alert - this.alarm) * (1 - Math.exp(-dt*5));
        if (!outside) {
            this.compose(camera, u);
            const power = signal && s < .62 ? .74 + .26*cos(s*48) : 1;
            this.bridge.tick(t, this.alarm, power);
            this.projection.root.setEnabled(!close(camera));
            this.projection.tick(t, this.alarm, power);
            this.light.position.x = close(camera) ? stations[speaker] ?? 0 : .4*sin(t*1.3);
            this.light.diffuse = Color3.Lerp(rgb('#2bcfff'), rgb('#ff4135'), this.alarm);
            this.light.intensity = power * (.52 + this.alarm * (.25 + .22*sin(t*6)));
            this.perform(shot, s, talk, dt);
        }
        this.space.background(t, outside);
        const visibility = min(smooth(t/.48), smooth((this.duration-t)/.55));
        $('film-fade').style.opacity = 1 - visibility;
        $('film-location').style.opacity = smooth((t-.35)/.48)*smooth((3.7-t)/.6);
        $('film-caption').style.opacity = min(smooth(s/.16), smooth((seconds-s)/.14));
        if (!shot.line) {
            $('film-title').style.opacity = smooth((u-.17)/.23);
            $('film-title').style.transform = 'scale(' + (.87 + .18*u) + ')';
        }
        $('film-progress').style.transform = 'scaleX(' + t/this.duration + ')';
        return false;
    }

    perform(shot, s, talk, dt) {
        const { speaker, gesture, camera, mood } = shot;
        const amount = smooth(s/.6) * smooth((shot.seconds-s)/.66);
        const salute = gesture === 'salute';
        const table = camera === 'table';
        for (const member of this.crew) {
            const { x, key, i, pilot } = member;
            const speaking = speaker === key;
            // Each listener turns a little later. A speaker looks up from the
            // console or across to the actor on the other side of the cut.
            const towards = stations[speaker] ?? 0;
            const focus = speaking ? (key === 'mira' ? .36 : -.42) : towards;
            const glancingDown = table || (speaking && gesture === 'console' && s < 1.15);
            const exchange = smooth((s-.35)/.48) * smooth((shot.seconds-s-.25)/.72);
            const glance = camera === 'command' ? .35 - .62*smooth(s*.81) : -x*.072 + .16*sin(s*1.8);
            const turn = glancingDown ? -x*.22 : speaking && close(camera) ? glance :
                Math.atan((focus-x)*.64) * (speaking ? .47 + .38*exchange : .72);
            const nod = speaking ? .048*sin(6.6*s) - talk*.033 : .022*sin(2*s+i);
            const response = 1 - Math.exp(-dt*(speaking ? 8 : 4+i));
            member.look += (turn - member.look)*response;
            member.tilt += ((glancingDown ? -.24 : .015) + nod - member.tilt)*response;
            pilot.pose(this.time, {
                talk: speaking ? talk : 0, tilt: member.tilt, look: member.look,
                mood: speaking ? mood : this.alarm > .25 ? 'concerned' : 'calm',
                gesture: speaking ? gesture : key === 'pip' ? 'console' : table && key === 'mira' ? 'ear' : 'rest',
                amount: salute && speaking ? smooth((s-2.4)/.6)*amount :
                    speaking || key !== 'pip' ? amount : .72 + .16*sin(s*3)
            });
        }
    }

    compose(camera, u) {
        const stage = this.stage, aspect = innerWidth/innerHeight;
        const fit = (fov,width,d) => max(fov * min(1,aspect), 2*Math.atan(width/(2*d*max(1,aspect))));
        if (camera === 'wide') {
            stage.view(v(-.7+u*1.1, 1.95-u*.31, -5.8+.7*u), v(0,1.3,0), 0, fit(.8,6.1,5.4-.7*u));
        } else if (camera === 'table') {
            const side = this.index%2 ? -1 : 1;
            stage.view(v(side*(.98-u*1.6), 1.67-.18*u, -3.71+.28*u), v(0,1.39,-1.56),
                .035*(.5-u), fit(.69,1.92,2.1-.27*u));
        } else if (close(camera)) {
            const command = camera === 'command', x = stations[command ? 'mira' : camera];
            const side = Math.sign(x), z = Math.abs(x)>2 ? -.3 : 0;
            const d = (command ? 2.12 : 1.79) - (command ? .56 : .22)*u;
            stage.view(v(x-side*(command ? .52-u*.57 : .49-u*.32), command ? 1.14+.24*u : 1.62+.13*sin(PI*u), z-d),
                v(x-side*.085, command ? 1.45+.075*u : camera === 'sola' ? 1.58 : 1.52, z-.12),
                command ? -.035 : 0, fit(.74,1.11,d-.27));
        } else {
            const x = camera === 'left' ? -1.59 : camera === 'right' ? 1.59 : 0;
            stage.view(v(x*.82+.32-.61*u, 1.51+.16*u, -2.88+.23*u), v(x,1.43,-.1), .012, fit(.7,2.95,2.53-.23*u));
        }
    }

    dispose() {
        if (this.paused) this.pause(false);
        this.space.dispose();
        this.crew.forEach(m => m.pilot.dispose());
        this.projection.dispose();
        this.bridge.dispose();
        this.rim.dispose();
        this.light.dispose();
        this.stage.camera.minZ = this.minZ;
        $('cinema').hidden = true;
    }
}
