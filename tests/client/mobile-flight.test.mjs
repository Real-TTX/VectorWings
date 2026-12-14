import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PilotSim } from '../../src/client/game/pilot.js';

const step = (pilot, dt, controls) => pilot.update(dt, { x: 0, y: 0, touchSteer: true, ...controls });

test('touch brakes quickly after release, retaining normal cruise and maximum lateral speed', () => {
    for (const fps of [30, 60, 120]) {
        const pilot = new PilotSim(0, 0, { bounds: [500, 2, 45] });
        for (let frame = 0; frame < fps; frame++) step(pilot, 1/fps, { x: 1 });
        assert.ok(pilot.vx > pilot.lateral * .99 && pilot.vx <= pilot.lateral);
        const start = pilot.x;
        for (let frame = 0; frame < fps; frame++) step(pilot, 1/fps, {});
        assert.ok(pilot.x - start < 1.8);
        assert.ok(Math.abs(pilot.vx) < .001);
    }
});

test('bank animation cannot keep side-flight acceleration active after release', () => {
    const rail = new PilotSim(0, 0, { bounds: [500, 2, 45] });
    const arena = new PilotSim(0, 0, { arena: true, field: { radius: 500, ceiling: 100 } });
    for (const pilot of [rail, arena]) {
        const dt = 1/60;
        for (let frame = 0; frame < 60; frame++) step(pilot, dt, { x: 1, tilt: 1 });
        const fast = pilot.heading;
        for (let frame = 0; frame < 60; frame++) step(pilot, dt, { x: 1 });
        if (pilot.arena) assert.ok(Math.abs(pilot.heading - fast - fast/1.6) < .001);
        else assert.ok(Math.abs(pilot.vx - pilot.lateral) < .01);
    }
});

test('a normal Lock release fires once, a cancelled touch discards the charge', () => {
    for (const cancelCharge of [false, true]) {
        const pilot = new PilotSim(0, 0);
        for (let frame = 0; frame < 60; frame++) step(pilot, 1/60, { charge: true });
        assert.equal(pilot.charged, true);
        assert.equal(step(pilot, 1/60, { cancelCharge }).chargedShot, !cancelCharge);
        assert.equal(step(pilot, 1/60, {}).chargedShot, false);
        assert.equal(pilot.charge, 0);
    }
});
