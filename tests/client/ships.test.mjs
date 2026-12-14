import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { ShipView } from '../../src/client/render/actors.js';
import { SHIPS, TEAM } from '../../src/client/render/models.js';

function setup(t) {
    const engine = new NullEngine();
    t.after(() => engine.dispose());
    return {
        scene: new Scene(engine), time: 0, camera: { position: Vector3.Zero() }, sunDir: Vector3.Up(),
        hemi: { diffuse: Color3.White(), groundColor: Color3.White() }, sun: { diffuse: Color3.White() }
    };
}

test('each pilot draws one articulated hull and one wake, including all engine outlets and lights', t => {
    const stage = setup(t), { scene } = stage;
    for (const quality of ['high', 'low']) {
        stage.quality = quality;
        for (const { id } of SHIPS) {
            const pilot = new ShipView(stage, id, id + 1, { shadow: false });
            const { body, wingtips, engines, accent } = pilot.ship;
            assert.equal(accent, TEAM[id + 1]);
            assert.equal(engines.length, [2, 1, 4][id]);
            assert.equal(wingtips.length, 2);
            assert.ok(wingtips[0].x * wingtips[1].x < 0);
            assert.equal(scene.meshes.length, 2);
            const pivots = body.getVerticesData('pivot'), axes = body.getVerticesData('shaft');
            for (const data of [pivots, axes]) {
                assert.equal(data.length, body.getTotalVertices() * 4);
                assert.ok(data.every(Number.isFinite));
            }
            const joints = new Set(), rotors = new Set();
            for (let i = 0; i < pivots.length; i += 4) {
                const joint = pivots[i + 3];
                if (!joint) continue;
                joints.add(joint);
                assert.ok(Math.abs(Math.hypot(axes[i], axes[i + 1], axes[i + 2]) - 1) < 1e-6);
                if (Math.abs(joint) === 5) rotors.add(pivots[i]);
            }
            for (const joint of [-1, 1, -2, 2, 4, 5]) assert.ok(joints.has(joint));
            for (const engine of engines) assert.ok(rotors.has(Math.fround(engine.x)));
            pilot.dispose();
            assert.equal(scene.meshes.length + scene.transformNodes.length, 0);
            assert.ok(scene.materials.every(m => m === scene.defaultMaterial));
        }
    }
});

test('pilots bank, brake, boost and take hits independently while the flight path stays fixed', t => {
    const stage = setup(t), pos = new Vector3(1, 2, 3);
    const a = new ShipView(stage, 0, 0), b = new ShipView(stage, 0, 3);
    for (let i = 0; i < 30; i++) {
        stage.time += 1 / 60;
        a.place(pos, 0, 0, -.8, null, -1);
        b.place(pos, 0, 0, .8, null, 1);
    }
    const { trim, drive, condition } = a.ship;
    assert.ok(trim.x < -.4 && trim.y > .4 && trim.w > .3);
    assert.ok(b.ship.trim.x > .4 && b.ship.trim.y < -.4 && b.ship.trim.w < -.3);
    assert.ok(trim.z > 1 && drive.y < -.45);
    assert.ok(b.ship.trim.z === 0 && b.ship.drive.y > .99);
    const spin = drive.w;
    a.impact();
    stage.time += 1 / 60;
    a.place(pos, 0, 0, 0, null, 1, .6, true, true);
    assert.ok(drive.z === 1 && drive.w > spin && drive.w - spin < .1);
    assert.ok(condition.x > .9 && condition.y === .6 && condition.z > 0 && condition.w > 0);
    assert.ok(a.model.isEnabled() && a.model.rotationQuaternion.z !== 0);
    assert.deepEqual(a.root.position.asArray(), pos.asArray());
    assert.deepEqual(b.ship.condition.asArray(), [0, 0, 0, 0]);
    for (let i = 0; i < 60; i++) {
        stage.time += 1 / 60;
        a.place(pos, 0, 0, 0);
    }
    assert.ok(trim.z < .01 && condition.x === 0 && drive.z < .01);
    for (let i = 0; i < 30; i++) {
        stage.time += 1 / 60;
        a.place(pos, 0, 0, 0, null, .35);
    }
    assert.ok(Math.abs(drive.y - .35) < .001 && drive.z < .01);
    a.dispose();
    b.dispose();
});
