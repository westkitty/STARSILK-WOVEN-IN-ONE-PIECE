import test from 'node:test';
import assert from 'node:assert/strict';
import { SoundSystem } from '../src/audio.js';

function fakeContext() {
  const nodes = [];
  const parameter = () => ({ value: 0, setValueAtTime(value) { this.value = value; }, exponentialRampToValueAtTime(value) { this.value = value; }, setTargetAtTime(value) { this.value = value; } });
  const node = () => {
    const value = {
      gain: parameter(), frequency: parameter(), Q: parameter(), pan: parameter(),
      connected: false, stopped: false,
      connect() { this.connected = true; }, disconnect() { this.connected = false; },
      start() {}, stop(when) { if (when === undefined) this.stopped = true; },
    };
    nodes.push(value); return value;
  };
  return {
    state: 'suspended', sampleRate: 1000, currentTime: 0, destination: {}, nodes,
    createGain: node, createOscillator: node, createStereoPanner: node,
    createBufferSource: node, createBiquadFilter: node,
    createBuffer(_channels, length) { const data = new Float32Array(length); return { getChannelData() { return data; } }; },
    async resume() { this.state = 'running'; }, async suspend() { this.state = 'suspended'; }, async close() { this.state = 'closed'; },
  };
}

test('audio remains locked until explicit user-gesture unlock', async () => {
  let created = 0;
  const sound = new SoundSystem({ contextFactory: () => { created++; return fakeContext(); } });
  sound.update({ edges: [], vessels: [] }, 'observatory', { id: 'vessel-1', phase: 'arrival' });
  assert.equal(created, 0);
  assert.equal(sound.getStatus().state, 'locked');
  assert.equal(await sound.unlock(), true);
  assert.equal(created, 1);
  assert.equal(sound.getStatus().voices, 5);
  await sound.unlock();
  assert.equal(created, 1, 'unlock must reuse the single context');
  await sound.dispose();
});

test('mechanical cues trigger on transitions and the total voice count is bounded', async () => {
  const context = fakeContext();
  const sound = new SoundSystem({ contextFactory: () => context });
  await sound.unlock();
  const world = { edges: [], vessels: [], time: 0 };
  const vessel = { id: 'vessel-1', phase: 'mag-lock' };
  sound.update(world, 'journey', vessel);
  const voices = sound.getStatus().voices;
  for (let i = 0; i < 50; i++) sound.update(world, 'journey', vessel);
  assert.equal(sound.getStatus().voices, voices);
  for (let i = 0; i < 100; i++) {
    sound.update(world, 'journey', { id: `vessel-${i}`, phase: i % 2 ? 'launch' : 'arrival' });
    assert(sound.getStatus().voices <= 16);
  }
  assert(context.nodes.some(node => node.stopped && !node.connected), 'evicted voices must be stopped and disconnected');
  await sound.dispose();
  assert.equal(sound.getStatus().voices, 0);
  assert.equal(context.state, 'closed');
  assert(context.nodes.every(node => !node.connected));
});

test('independent buses, mute, archival silence and suspension remain controllable', async () => {
  const context = fakeContext();
  const sound = new SoundSystem({ contextFactory: () => context });
  await sound.unlock();
  sound.setVolumes({ music: 0, ambience: 0.2, effects: 0.45 });
  assert.deepEqual(sound.getStatus().volumes, { music: 0, ambience: 0.2, effects: 0.45 });
  sound.setMuted(true);
  sound.update({ edges: [], vessels: [] }, 'journey', { id: 'vessel-1', phase: 'arrival' });
  assert.equal(sound.getStatus().voices, 5);
  sound.setMuted(false);
  sound.update({ edges: [], vessels: [] }, 'archive', { id: 'vessel-2', phase: 'arrival' });
  assert.equal(sound.getStatus().voices, 5);
  await sound.suspend();
  assert.equal(sound.getStatus().state, 'suspended');
  await sound.resume();
  assert.equal(sound.getStatus().state, 'running');
  await sound.dispose();
});
