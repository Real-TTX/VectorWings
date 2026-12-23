import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hangarView } from '../../src/client/menu-scene.js';

// Where the ship stands on the page: the field of view is one radian on the shorter side (Stage.baseFov, Stage.resize), the camera is 1.6 above the ship.
function ship(width, height, side) {
    const { shift, back, look } = hangarView(width, height, side);
    const focal = Math.min(width, height) / 2 / Math.tan(.5), up = Math.atan2(look - 14.6, back);
    const depth = back * Math.cos(up) - 1.6 * Math.sin(up), below = back * Math.sin(up) + 1.6 * Math.cos(up);
    // half as wide as the broadest view of a ship
    return { x: width / 2 - shift / depth * focal, y: height / 2 + below / depth * focal, half: 2.8 / depth * focal };
}

// The columns of flight.css: the page's own margin or the safe area beside it, the card, on both sides of it a gap of 16 and an arrow of 58.
const margin = (width, inset) => Math.max(Math.min(72, Math.max(18, width * .05)), inset);
const PHONES = [[874, 402, 62], [852, 393, 59], [844, 390, 47], [812, 375, 50], [667, 375, 0]];
const TABLETS = [[1376, 1032, 0], [1210, 834, 0], [1133, 744, 0], [1920, 1080, 0], [1280, 720, 0]];

test('in the hangar the ship turns on the left of the card and its arrow', () => {
    for (const [width, height, inset] of [...PHONES, ...TABLETS]) {
        const card = height <= 520 ? Math.max(260, Math.min(400, width * .45)) : 400;
        const arrow = width - margin(width, inset) - 58 - 16 - card - 16 - 58;
        const { x, y, half } = ship(width, height, 1);
        assert.ok(x - half > 0, `${width} × ${height}: cut off on the left`);
        assert.ok(x + half < arrow + 8, `${width} × ${height}: behind the card`);
        assert.ok(y > height * .3 && y < height * .7);
    }
});

test('in the pilot file it turns between the card and the portrait', () => {
    for (const [width, height] of TABLETS) {
        const { x, half } = ship(width, height, -1);
        assert.ok(x - half > margin(width, 0) + 520, `${width} × ${height}: behind the card`);
        assert.ok(x + half < width - margin(width, 0) - 150 + 8, `${width} × ${height}: behind the portrait`);
    }
});

test('on an upright screen the card is as wide as the page: the ship is above it in the hangar, below it in the pilot file', () => {
    for (const [width, height] of [[1032, 1376], [834, 1210], [744, 1133], [402, 874], [390, 844], [320, 568]]) {
        const above = ship(width, height, 1), below = ship(width, height, -1);
        assert.equal(above.x, width / 2);
        assert.ok(above.y < height * .5);
        assert.equal(below.x, width / 2);
        assert.ok(below.y > height * .75 && below.y < height * .85, `${width} × ${height}: ${below.y / height}`);
    }
});
