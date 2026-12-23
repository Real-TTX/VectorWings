import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { Notice } from '../../src/client/ui/notice.js';
import { LOST, WORKING } from '../../src/client/words.js';

let element, line;
const shown = () => [element.textContent, element.dataset.kind];

beforeEach(() => {
    mock.timers.enable({ apis: ['setTimeout'] });
    element = { textContent: '', dataset: {} };
    line = new Notice(element);
});
afterEach(() => mock.timers.reset());

test('a message goes after five seconds, or stays until the next one, and says whether something went wrong', () => {
    line.show('Konto angelegt.');
    assert.deepEqual(shown(), ['Konto angelegt.', 'info']);
    mock.timers.tick(4000);
    line.show('Das hat nicht geklappt.', false, 'error');
    // the time of the first one is over, the second one has its own
    mock.timers.tick(4000);
    assert.deepEqual(shown(), ['Das hat nicht geklappt.', 'error']);
    mock.timers.tick(1000);
    assert.equal(element.textContent, '');
    line.show('Verbinde …', true);
    mock.timers.tick(60000);
    assert.deepEqual(shown(), ['Verbinde …', 'info']);
    line.show();
    assert.equal(element.textContent, '');
});

test('what lasts gives way to a message and comes back', () => {
    line.last(LOST);
    assert.deepEqual(shown(), [LOST, 'error']);
    line.show('Konto angelegt.');
    mock.timers.tick(5000);
    assert.deepEqual(shown(), [LOST, 'error']);
    // a tap takes the last message away, not this one
    line.show();
    assert.equal(element.textContent, LOST);
    line.last('');
    assert.equal(element.textContent, '');
});

test('what lasts does not take the line from a message, and is gone once it is over', () => {
    line.show('Deine Akte konnte nicht gespeichert werden.', false, 'error');
    line.last(LOST);
    assert.match(element.textContent, /^Deine Akte/);
    line.last('');
    assert.match(element.textContent, /^Deine Akte/);
    mock.timers.tick(5000);
    assert.equal(element.textContent, '');
});

test('done() takes only its own message away', () => {
    line.show('Verbinde …', true);
    line.show('Diese Version ist zu alt.', false, 'error');
    line.done('Verbinde …');
    assert.equal(element.textContent, 'Diese Version ist zu alt.');
    line.show('Verbinde …', true);
    line.done('Verbinde …');
    assert.equal(element.textContent, '');
});

test('something slow says so after a moment, and only as long as it lasts', () => {
    let over = line.slow(WORKING);
    mock.timers.tick(599);
    over();
    mock.timers.tick(5000);
    assert.equal(element.textContent, '', 'it was over in time');

    over = line.slow(WORKING);
    mock.timers.tick(20000);
    assert.deepEqual(shown(), [WORKING, 'info']);
    over();
    assert.equal(element.textContent, '');

    // an error that came meanwhile stays
    over = line.slow(WORKING);
    mock.timers.tick(600);
    line.show('Diese Partie gibt es nicht.', false, 'error');
    over();
    assert.deepEqual(shown(), ['Diese Partie gibt es nicht.', 'error']);
});

test('something slow takes the line from what lasts, but not from a message or from a screen that says it itself', () => {
    line.last(LOST);
    let over = line.slow(WORKING);
    mock.timers.tick(600);
    assert.equal(element.textContent, WORKING);
    over();
    assert.equal(element.textContent, LOST);

    line.show('Verbinde …', true);
    over = line.slow(WORKING);
    mock.timers.tick(600);
    assert.equal(element.textContent, 'Verbinde …');
    over();
    line.done('Verbinde …');

    over = line.slow(WORKING, () => true);
    mock.timers.tick(600);
    assert.equal(element.textContent, LOST);
    over();
});
