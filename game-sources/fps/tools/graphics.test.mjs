import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AdaptiveGraphics, graphicsProfile, normalizeGraphicsMode } from '../public/js/graphics.js';
test('presentation presets retain desktop resolution cap and handle invalid preferences', () => {
  assert.equal(normalizeGraphicsMode('unknown'), 'auto');
  assert.deepEqual(graphicsProfile('low', 2), { quality:'low', pixelRatio:0.75, shadows:false, antialias:false });
  assert.equal(graphicsProfile('high', 3).pixelRatio, 2);
});
const feed = (controller, seconds, active = true, count = 400) => {
  const changes=[];
  for(let i=0;i<count;i++){ const value=controller.observe(seconds,active); if(value)changes.push(value); }
  return changes;
};
test('stable fast play and manual modes never downgrade', () => {
  assert.equal(feed(new AdaptiveGraphics('auto'), 1/60).length, 0);
  for(const mode of ['med','high','low']) assert.equal(feed(new AdaptiveGraphics(mode), 1/20).length, 0);
});
test('sustained slow play reduces rendering within a fixed floor and does not oscillate', () => {
  const controller = new AdaptiveGraphics('auto');
  const changes = feed(controller, 1/30, true, 1000);
  assert.deepEqual(changes.map(p=>p.pixelRatio), [0.85,0.7,0.6]);
  assert.deepEqual(changes.map(p=>p.shadows), [true,false,false]);
  assert.equal(feed(controller,1/60).length,0);
});
test('background time and isolated stalls cannot trigger quality changes', () => {
  const controller = new AdaptiveGraphics('auto');
  assert.equal(feed(controller,1/20,false).length,0);
  assert.equal(feed(controller,2,false).length,0);
  for(let i=0;i<10;i++) {
    assert.equal(feed(controller,1/60,true,120).length,0);
    assert.equal(controller.observe(2,true),null);
  }
  assert.equal(feed(controller,1/60).length,0);
});
test('sustained very slow active frames still trigger Auto reductions', () => {
  for(const seconds of [0.3,2]) {
    const changes=feed(new AdaptiveGraphics('auto'),seconds,true,200);
    assert.deepEqual(changes.map(p=>p.pixelRatio),[0.85,0.7,0.6]);
  }
});
