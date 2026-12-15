import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import '@babylonjs/core/Meshes/instancedMesh.js';
import { Level, LEVELS } from '../../src/client/level.js';
import { Rail } from '../../src/client/rail.js';
import { planetaryChart } from '../../src/client/render/planets.js';
import { createWorld } from '../../src/client/worlds/index.js';
import '../../src/client/worlds/all.js';

function setup(t) {
    const engine = new NullEngine(), scene = new Scene(engine);
    t.after(() => engine.dispose());
    const mat = new StandardMaterial('shared', scene);
    return {
        engine, scene, camera: { position: Vector3.Zero() }, time: 0,
        flat: mat, flatShiny: mat, unlit: mat, glowMaterial: () => mat, addGlow() {},
        backdrop: new TransformNode('background', scene)
    };
}

function checkMeshes(scene, checked) {
    for (const mesh of scene.meshes) {
        if (checked.has(mesh.uniqueId)) continue;
        checked.add(mesh.uniqueId);
        assert.ok(mesh.getVerticesData('position').every(Number.isFinite), mesh.name);
        assert.ok(mesh.computeWorldMatrix(true).asArray().every(Number.isFinite), mesh.name);
    }
}

for (const def of LEVELS.missions) test(def.key + ' streams scenery through boss flight and releases it', t => {
    const stage = setup(t), checked = new Set();
    const level = new Level(def), rail = new Rail(def.curve, def.speed);
    const world = createWorld(def.key, stage, { rail, level });
    world.prewarm?.(0);
    for (const time of [0, 7, 18, 54, 80, def.bossAt, def.bossAt + 25]) {
        stage.time = time;
        const s = time * rail.speed;
        for (let i = 0; i < 13; i++) world.update(s, time);
        assert.ok(world.streamer.chunks.size > 0);
        checkMeshes(stage.scene, checked);
    }
    world.dispose();
    assert.equal(stage.scene.meshes.length, 0);
    assert.deepEqual(stage.scene.transformNodes, [stage.backdrop]);
    assert.deepEqual(stage.scene.materials.map(m => m.name), ['shared']);
});

test('the four lake arches have solid feet and open flight lanes', t => {
    const stage = setup(t);
    const world = createWorld('arena', stage, { field: LEVELS.arena });
    world.update(0, 1);
    checkMeshes(stage.scene, new Set());
    for (const spawn of LEVELS.arena.spawns) assert.equal(world.collide(...spawn), false);
    for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4, u = Math.cos(a), v = Math.sin(a);
        const x = u * 95, z = v * 95;
        assert.equal(world.collide(x, 15, z), false);
        assert.equal(world.collide(x, 34.5, z), true);
        for (const off of [-30.5, 30.5]) assert.ok(world.collide(x + v * off, 3, z - u * off));
    }
    world.dispose();
    assert.equal(stage.scene.meshes.length, 0);
});

test('animated planet layers follow chapter selection and dispose their own materials', t => {
    const stage = setup(t);
    const nodes = LEVELS.missions.map(({ key, seed }, i) => ({
        look: key, seed, radius: 15, center: new Vector3(i * 54, 0, 0)
    }));
    const planets = planetaryChart(stage, nodes);
    nodes.forEach((_, i) => planets.tick(.1, i));
    checkMeshes(stage.scene, new Set());
    planets.dispose();
    assert.equal(stage.scene.meshes.length, 0);
    assert.deepEqual(stage.scene.materials.map(m => m.name), ['shared']);
});
