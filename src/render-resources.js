import * as THREE from 'three';

/** Dispose the resources owned by one tree, including per-instance GPU buffers.
 * Assets never share resources across independently disposable trees.
 */
export function disposeObjectTree(group) {
  if (!group) return;
  const geometries = new Set(), materials = new Set(), textures = new Set();
  group.traverse(object => {
    if (object.isInstancedMesh) object.dispose();
    if (object.geometry) geometries.add(object.geometry);
    for (const material of object.material ? (Array.isArray(object.material) ? object.material : [object.material]) : []) {
      materials.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
      for (const uniform of Object.values(material.uniforms || {})) if (uniform?.value?.isTexture) textures.add(uniform.value);
    }
  });
  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
  group.removeFromParent();
  group.clear();
}

/** Batch only sibling meshes with identical resource and render state.
 * Returned moving parts, named sockets, groups, and independently animated meshes
 * stay addressable. No geometry is baked into another coordinate frame.
 */
export function optimizeStaticAsset(asset) {
  const protectedParts = new Set();
  for (const value of Object.values(asset)) {
    for (const part of Array.isArray(value) ? value : [value]) if (part?.isObject3D) protectedParts.add(part);
  }
  let mergedMeshes = 0, batches = 0;
  const visit = parent => {
    for (const child of [...parent.children]) visit(child);
    const candidates = new Map();
    for (const child of parent.children) {
      if (!child.isMesh || child.isInstancedMesh || child.children.length || protectedParts.has(child) || !child.visible || Array.isArray(child.material) || child.material.transparent || child.morphTargetInfluences || child.isSkinnedMesh) continue;
      const key = [child.geometry.uuid, child.material.uuid, child.castShadow, child.receiveShadow, child.renderOrder, child.layers.mask].join(':');
      if (!candidates.has(key)) candidates.set(key, []);
      candidates.get(key).push(child);
    }
    for (const meshes of candidates.values()) {
      if (meshes.length < 2) continue;
      const first = meshes[0], batch = new THREE.InstancedMesh(first.geometry, first.material, meshes.length);
      batch.name = `Static asset batch (${meshes.length})`;
      batch.castShadow = first.castShadow; batch.receiveShadow = first.receiveShadow;
      batch.renderOrder = first.renderOrder; batch.layers.mask = first.layers.mask;
      for (let i = 0; i < meshes.length; i++) {
        meshes[i].updateMatrix(); batch.setMatrixAt(i, meshes[i].matrix);
        parent.remove(meshes[i]);
      }
      batch.instanceMatrix.needsUpdate = true;
      batch.computeBoundingBox(); batch.computeBoundingSphere();
      batch.updateMatrix(); batch.matrixAutoUpdate = false;
      parent.add(batch); mergedMeshes += meshes.length; batches++;
    }
    for (const child of parent.children) {
      if (child.isMesh && !protectedParts.has(child)) { child.updateMatrix(); child.matrixAutoUpdate = false; }
    }
  };
  visit(asset.group);
  asset.group.userData.staticBatching = { mergedMeshes, batches, drawCallsSaved: mergedMeshes - batches };
  return asset;
}

export function clothBudget(quality) {
  if (quality === 'low') return { width: 512, height: 768, segmentsX: 24, segmentsY: 32, anisotropy: 1 };
  if (quality === 'high') return { width: 1024, height: 1536, segmentsX: 64, segmentsY: 64, anisotropy: 4 };
  return { width: 768, height: 1152, segmentsX: 48, segmentsY: 48, anisotropy: 2 };
}

export function graphLayoutKey(world) {
  return JSON.stringify([
    world.nodes.map(node => [node.id, node.name, node.position]),
    world.edges.map(edge => [edge.id, edge.a, edge.b]),
  ]);
}

export function visibleInHierarchy(object) {
  for (let current = object; current; current = current.parent) if (!current.visible) return false;
  return true;
}

export function pointOnMapPlane(ray, map, target = new THREE.Vector3()) {
  map.updateWorldMatrix(true, false);
  const normal = new THREE.Vector3(0, 1, 0).transformDirection(map.matrixWorld);
  const origin = new THREE.Vector3().setFromMatrixPosition(map.matrixWorld);
  if (!ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(normal, origin), target)) return null;
  return map.worldToLocal(target);
}
