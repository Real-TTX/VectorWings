import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { createBoss } from '../../src/client/bosses/index.js';
import { LEVELS } from '../../src/client/level.js';
import { Rail } from '../../src/client/rail.js';
import { BOSS_INTRO, PHASE_BREAK } from '../../src/client/net/loopback.js';

function createStage(engine) {
    const scene = new Scene(engine);
    const mat = new StandardMaterial('shared', scene);
    return {
        scene, time: 0, camera: { position: Vector3.Zero() }, sunDir: Vector3.Up(),
        hemi: { diffuse: Color3.White(), groundColor: Color3.White() }, sun: { diffuse: Color3.White() },
        flat: mat, flatShiny: mat, unlit: mat, glowMaterial: () => mat, addGlow() {}, glow: { setEffectIntensity() {} }
    };
}

for (const def of LEVELS.missions) test(def.boss + ' tracks its moving targets through the intro, all phases and defeat', () => {
    const engine = new NullEngine();
    try {
        const stage = createStage(engine);
        const boss = createBoss(def.key, stage, def);
        boss.setVisible(true);
        const rail = new Rail(def.curve, def.speed);
        const { parts, phases } = def.bossDef;
        const max = parts.map(([, hp]) => hp);
        const hp = [...max];
        const start = def.bossAt + BOSS_INTRO;
        function check(phase, elapsed, downT = -1) {
            const introU = phase === 0 && elapsed < 0 ? 1 + elapsed / BOSS_INTRO : null;
            const phaseStart = start + phase * 12;
            const t = stage.time = phaseStart + elapsed;
            const info = {
                rail, sRail: def.speed * t, t, introU, fightT: Math.max(0, t - start), phase, phaseStart,
                phaseT: Math.max(0, elapsed), opening: Math.max(0, elapsed + (phase ? PHASE_BREAK : 0)), hp, max, downT
            };
            boss.pose(info);
            boss.finish.update(boss.parts, 1 / 60, info);
            const targets = boss.parts.filter(p => p.active);
            assert.deepEqual(targets.map(p => p.index), phases[phase].filter(i => hp[i] > 0));
            for (const [i, p] of targets.entries()) {
                const expected = Vector3.TransformCoordinates(p.center, p.node.computeWorldMatrix(true));
                assert.ok(Vector3.Distance(p.pos, expected) < .001, 'stale hit position ' + p.index);
                const lamp = boss.finish.lamps[i];
                assert.deepEqual(p.pos.asArray(), [lamp.x, lamp.y, lamp.z]);
                assert.ok(p.node.isEnabled() && p.radius > 0);
            }
            for (const mesh of stage.scene.meshes) {
                assert.ok(mesh.computeWorldMatrix(true).m.every(Number.isFinite), mesh.name);
                if (mesh.material === boss.finish.metal)
                    assert.ok(mesh.isVerticesDataPresent('edgeDistance'), mesh.name);
            }
            return info;
        }
        check(0, -BOSS_INTRO);
        check(0, -2);
        for (const [phase, indices] of phases.entries()) {
            if (phase) check(phase, -PHASE_BREAK);
            const info = check(phase, 0);
            const target = boss.parts[indices[0]];
            target.hit = .15;
            hp[target.index] *= .5;
            check(phase, .2);
            assert.ok(boss.finish.power.x > .8 && boss.finish.damage.x === .5);
            check(phase, 3.4);
            let shots = 0;
            boss.attacks(info.phaseStart, info.phaseStart + 10, info, shot => {
                assert.ok(shot.origin.asArray().every(Number.isFinite));
                shots++;
            });
            assert.ok(shots > 0);
            for (const index of indices) hp[index] = 0;
        }
        check(phases.length - 1, 7, 2.2);
        assert.ok(boss.finish.power.asArray().every(n => n === 0));
        boss.dispose();
        assert.equal(stage.scene.meshes.length, 0);
        assert.ok(stage.scene.materials.includes(stage.flat));
        assert.ok(!stage.scene.materials.includes(boss.finish.metal));
    } finally { engine.dispose(); }
});
