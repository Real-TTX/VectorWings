import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { EnemyViews } from '../../src/client/render/enemy-views.js';
import { ENEMY_MODELS } from '../../src/client/render/models.js';
import { Level, LEVELS } from '../../src/client/level.js';
import { Rail } from '../../src/client/rail.js';

function setup(t) {
    const engine = new NullEngine();
    t.after(() => engine.dispose());
    const scene = new Scene(engine);
    return new EnemyViews({
        scene, camera: { position: Vector3.Zero() }, sunDir: Vector3.Up(),
        hemi: { diffuse: Color3.White(), groundColor: Color3.White() }, sun: { diffuse: Color3.White() }
    });
}

test('squadrons share geometry and paint, including lamps, hinges and mirrored feet', t => {
    const views = setup(t), { scene } = views.stage;
    let id = 0;
    for (const kind of Object.keys(ENEMY_MODELS)) {
        const a = views.show(id++, kind), b = views.show(id++, kind);
        assert.equal(a.body.sourceMesh, b.body.sourceMesh);
        assert.notEqual(a.motion, b.motion);
        assert.equal(!!a.head, ['walker', 'turret', 'tank'].includes(kind));
        for (const mesh of [a.body, a.head].filter(Boolean)) {
            const src = mesh.sourceMesh, rig = src.getVerticesData('rig');
            assert.equal(mesh.instancedBuffers.motion, a.motion);
            assert.equal(src.material, views.metal);
            assert.equal(rig.length, 4 * src.getTotalVertices());
            assert.ok(rig.every(Number.isFinite));
            assert.ok(src.getVerticesData('edgeDistance').some(x => x === 0), kind);
            const has = (channel, predicate) => rig.some((x, i) => i % 4 === channel && predicate(x));
            if (mesh === (a.head ?? a.body) && kind !== 'rock') assert.ok(has(2, x => x >= 1), kind);
            if (['fighter', 'ace', 'bomber'].includes(kind)) assert.ok(has(0, x => x > 0));
            if (['fighter', 'ace', 'bomber', 'carrier', 'drone'].includes(kind)) assert.ok(has(2, x => x > 1));
            if (kind === 'walker' && mesh === a.body) {
                for (const side of [-1, 1]) assert.ok(has(3, x => x === side));
            }
        }
    }
    views.dispose();
    assert.equal(scene.meshes.length, 0);
    assert.equal(scene.transformNodes.length, 0);
    assert.ok(!scene.materials.includes(views.metal));
});

test('damage, charge, recoil and pool reuse are local to each instance', t => {
    const views = setup(t), def = LEVELS.missions[0], rail = new Rail(def.curve, def.speed);
    const level = new Level(def), e = level.enemies.find(e => e.kind === 'turret');
    const a = views.show(e.id, e.kind), b = views.show(900, e.kind);
    const fire = e.fireTimes[0];
    const pose = level.pose(e, fire, fire * rail.speed);
    assert.ok(pose.d > 14 && pose.d < 170);
    a.flash = .12;
    views.place(e, pose, rail, fire, 1 / 60, [0, 9, 0], e.hp / 2);
    assert.equal(a.motion.x, 1);
    assert.ok(a.motion.y > 1);
    assert.equal(a.motion.w, .5);
    assert.ok(a.head.position.z < -.2);
    assert.deepEqual(b.motion.asArray(), [0, 0, 0, 0]);
    views.hide(e.id);
    const recycled = views.show(901, e.kind);
    assert.equal(a, recycled);
    assert.equal(recycled.flash, 0);
    assert.equal(recycled.yaw, null);
    assert.deepEqual(recycled.motion.asArray(), [0, 0, 0, 0]);
});

test('ground heads turn toward the approaching pilot on curved rails', t => {
    const views = setup(t), def = LEVELS.missions.find(m => m.key === 'desert');
    const level = new Level(def), rail = new Rail(def.curve, def.speed);
    for (const kind of ['turret', 'tank', 'walker']) {
        const e = level.enemies.find(e => e.kind === kind);
        const time = e.t0 + 1, s = time * rail.speed;
        views.place(e, level.pose(e, time, s), rail, time, 1 / 60, [8, 12, 0], e.hp);
        const { head } = views.views.get(e.id);
        const front = Vector3.TransformNormal(new Vector3(0, 0, 1), head.computeWorldMatrix(true));
        const target = rail.toWorld(s, 8, 12).subtract(head.getAbsolutePosition());
        assert.ok(Vector3.Dot(front.normalize(), target.normalize()) > .9999, kind);
    }
});

test('campaign ground poses stay on their sites and leave the train track clear', () => {
    for (const def of LEVELS.missions) {
        const level = new Level(def);
        for (const p of level.grounds) {
            const e = level.byId.get(p.id);
            for (let i = -30; i < 50; i++) {
                const time = e.t0 + i / 10;
                const o = level.pose(e, time, time * def.speed);
                if (!o) continue;
                assert.equal(o.s, p.s);
                assert.equal(o.y, p.y);
                assert.ok(Math.abs(o.x - p.x) <= (p.kind === 'tank' ? 4 : 0));
                if (def.key === 'desert') assert.ok(Math.abs(o.x) - e.radius > 2.2);
            }
        }
    }
});
