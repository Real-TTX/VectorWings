import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import '@babylonjs/core/Materials/standardMaterial.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { dashboard, layout } from '../../src/client/render/dashboard.js';
import { scan } from '../../src/client/render/avionics.js';
import { TEAM } from '../../src/client/render/models.js';

test('three cockpit displays stay in the glass and clear of touch controls, including narrow phones', t => {
    const engine = new NullEngine();
    t.after(() => engine.dispose());
    const scene = new Scene(engine);
    for (const [w, h, stick, buttons] of [[1920, 820, 0, 0], [1280, 720, 0, 0], [1024, 768, 199, 282],
        [844, 390, 160, 237], [667, 375, 151, 225], [390, 844, 0, 0]]) {
        const plan = layout(w/h, 2*stick/h, 2*buttons/h);
        const { left, center, right } = plan;
        assert.ok(left.x - left.w/2 > (2*stick-w)/h);
        assert.ok(right.x + right.w/2 < (w-2*buttons)/h);
        assert.ok(left.x + left.w/2 < center.x - center.w/2);
        assert.ok(right.x - right.w/2 > center.x + center.w/2);
        for (const panel of [left, center, right]) {
            assert.ok(panel.y - panel.h/2 > -1 && panel.y + panel.h/2 < -.5);
        }
        const body = dashboard({ scene }, plan, TEAM[0], scene.defaultMaterial);
        assert.equal(scene.meshes.length, 1);
        assert.equal(body.renderingGroupId, 2);
        const coords = body.getVerticesData('uv');
        assert.equal(coords.length, body.getTotalVertices() * 2);
        assert.ok(coords.every(v => v >= 0 && v <= 1));
        assert.ok(body.getVerticesData('position').every(Number.isFinite));
        const panels = new Set();
        for (let i=0; i<coords.length; i+=2) {
            if (coords[i] > 0) panels.add(coords[i] < 420/1440 ? 'left' : coords[i] < 1020/1440 ? 'center' : 'right');
        }
        assert.equal(panels.size, 3);
        body.dispose();
    }
});

const view = (x, y, z) => ({ root: { position: new Vector3(x,y,z) } });
const pilot = (slot, x, z) => ({ slot, view: view(x,0,z), alive: true, cur: [] });

test('cockpit radar uses live relative positions, distinguishes wingmates and clears stale contacts', () => {
    const own = pilot(0, 1, 5), wing = pilot(1, 1, 15);
    const game = {
        pilots: new Map([[0,own], [1,wing]]), activeEnemies: [{ id: 8, e: { kind: 'fighter' } }],
        enemyViews: { views: new Map([[8, view(31,40,5)]]) }, phase: 'stage'
    };
    const data = { contacts: [], heading: 0 };
    scan(data, game, own);
    assert.equal(data.contacts.length, 2);
    assert.equal(data.contacts[0].type, 'wing');
    assert.ok(data.contacts[0].y > 0 && data.contacts[1].x > 0);
    assert.equal(data.enemies, 1);
    assert.equal(data.nearest, 50);
    data.heading = Math.PI / 2;
    wing.alive = false;
    scan(data, game, own);
    assert.equal(data.contacts.length, 1);
    assert.ok(data.contacts[0].y > 0 && Math.abs(data.contacts[0].x) < 1e-8);
    game.phase = 'boss';
    game.activeEnemies = [];
    game.boss = view(1,0,85);
    scan(data, game, own);
    assert.equal(data.contacts[0].type, 'boss');
    assert.equal(data.nearest, 80);
    game.phase = 'battle';
    game.arena = true;
    wing.alive = true;
    wing.view.root.position.z = 405;
    scan(data, game, own);
    assert.equal(data.contacts[0].type, 'rival');
    assert.equal(data.contacts[0].x, -1);
    assert.equal(data.nearest, 400);
    wing.alive = false;
    scan(data, game, own);
    assert.equal(data.nearest, Infinity);
    assert.equal(data.contacts.length, 0);
});
