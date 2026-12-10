/** Deterministic action sequences captured from the released simulation. */
export const SCENARIOS = ['first', 'interchange', 'thousand', 'silence', 'woven'].flatMap(demo => [1, 73, 879, 4294967295].map(seed => ({ demo, seed, ticks: 480 })));

export function runScenario(api, { demo, seed, ticks }) {
  const world = api.createWorld(demo, seed);
  let removed = null;
  for (let tick = 0; tick < ticks; tick++) {
    if (tick === 30 && demo === 'first') api.connect(world, world.nodes[0].id, world.nodes[1].id);
    if (tick === 60 && world.edges[0]) api.setEdgeActive(world, world.edges[0].id, false);
    if (tick === 140 && world.edges[0]) api.setEdgeActive(world, world.edges[0].id, true);
    if (tick === 150) api.updateNode(world, world.nodes[0].id, { capacity: 3, maintenance: true });
    if (tick === 210 && world.edges.length) {
      const edge = world.edges[Math.min(2, world.edges.length - 1)];
      removed = { a: edge.a, b: edge.b, capacity: edge.capacity };
      api.removeEdge(world, edge.id);
    }
    if (tick === 265) {
      const node = api.addNode(world, { name: 'Study added during operation', position: [80, 10, -50], capacity: 8 });
      api.connect(world, world.nodes[0].id, node.id, { capacity: 4 });
    }
    if (tick === 350 && removed && !world.edges.some(e => [e.a, e.b].includes(removed.a) && [e.a, e.b].includes(removed.b))) api.connect(world, removed.a, removed.b, { capacity: removed.capacity });
    api.stepWorld(world);
  }
  return world;
}
