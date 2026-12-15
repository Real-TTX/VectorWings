import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { LEVELS } from '../../src/client/level.js';
import { planetaryChart } from '../../src/client/render/planets.js';

function setup(t) {
    const engine = new NullEngine(), scene = new Scene(engine);
    t.after(() => engine.dispose());
    const nodes = LEVELS.missions.map(({ key, seed }, i) => ({
        look: key, seed, radius: 11 + i, center: new Vector3(i * 54, i - 2, 0)
    }));
    const chart = planetaryChart({ scene, camera: { position: Vector3.Zero() } }, nodes);
    return { chart, scene, nodes };
}

test('zoom keeps the atmosphere and all orbital layers on the selected globe', t => {
    const { chart, scene, nodes } = setup(t);
    const halo = scene.getMeshByName('upper-atmospheres');
    const initial = scene.meshes.length;
    for (const [index, node] of nodes.entries()) {
        const layers = scene.meshes.filter(m => m.position.equals(node.center));
        assert.ok(layers.length >= 2, node.look);
        for (const scale of [1.35, .9, 1]) {
            chart.focus(index, scale);
            const r = node.radius * scale;
            for (const mesh of layers) {
                assert.ok(mesh.position.equals(node.center), mesh.name);
                assert.deepEqual(mesh.scaling.asArray(), [r, r, r]);
            }
            const spheres = halo.getVerticesData('sphere');
            const radii = halo.material.serialize().floatsArrays.radii;
            assert.equal(halo.getVertexBuffer('sphere').isUpdatable(), false);
            for (let i = 0; i < nodes.length; i++) {
                assert.equal(radii[i], i === index ? r : nodes[i].radius);
                for (let v = 0; v < 6; v++) {
                    assert.equal(spheres[(i * 6 + v) * 4 + 3], i);
                }
            }
        }
    }
    assert.equal(scene.meshes.length, initial);
    chart.dispose();
});

test('clouds, rings, storms and shuttles move independently and hold still with a frozen clock', t => {
    const { chart, scene } = setup(t);
    const layer = name => scene.getMeshByName(name).rotationQuaternion;
    const ringNormal = Vector3.Up().applyRotationQuaternion(layer('desert-orbit'));
    const names = ['river-clouds', 'river-moons', 'desert-orbit', 'orbit-transports', 'city-transports',
        'frost-moons', 'tempest-vortex-north', 'tempest-vortex-south', 'caldera-orbit'];
    const initial = names.map(name => layer(name).clone());
    chart.tick(0, 0);
    names.forEach((name, i) => assert.ok(layer(name).equals(initial[i]), name));
    for (let i = 0; i < 60; i++) chart.tick(1 / 60, 0);
    for (const [i, name] of names.entries()) {
        assert.ok(!layer(name).equals(initial[i]), name);
        assert.ok(Math.abs(layer(name).length() - 1) < 1e-6);
    }
    assert.ok(Vector3.Up().applyRotationQuaternion(layer('desert-orbit')).equalsWithEpsilon(ringNormal));
    assert.ok(!layer('river-clouds').equals(layer('river-moons')));
    const selected = scene.getMeshByName('river').rotation.y;
    const other = scene.getMeshByName('city').rotation.y;
    chart.tick(1, 3);
    assert.ok(scene.getMeshByName('city').rotation.y - other > scene.getMeshByName('river').rotation.y - selected);
    chart.dispose();
});
