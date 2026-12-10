import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {disposeObjectTree,optimizeStaticAsset,graphLayoutKey,visibleInHierarchy,pointOnMapPlane} from '../src/render-resources.js';

test('owned-tree disposal releases instance handles and shared resources exactly once', () => {
  const group=new THREE.Group(),geometry=new THREE.BoxGeometry(),texture=new THREE.Texture();
  const material=new THREE.MeshBasicMaterial({map:texture});
  const mesh=new THREE.InstancedMesh(geometry,material,3),other=new THREE.Mesh(geometry,material);
  mesh.setColorAt(0,new THREE.Color('red'));group.add(mesh,other);
  const disposed={instance:0,geometry:0,material:0,texture:0};
  mesh.addEventListener('dispose',()=>disposed.instance++);
  geometry.addEventListener('dispose',()=>disposed.geometry++);
  material.addEventListener('dispose',()=>disposed.material++);
  texture.addEventListener('dispose',()=>disposed.texture++);
  disposeObjectTree(group);
  assert.deepEqual(disposed,{instance:1,geometry:1,material:1,texture:1});
  assert.equal(group.children.length,0);
});

test('owned shader-uniform textures are released with their scene', () => {
  const group=new THREE.Group(),texture=new THREE.Texture();let disposed=0;
  texture.addEventListener('dispose',()=>disposed++);
  const material=new THREE.ShaderMaterial({uniforms:{image:{value:texture}}});
  group.add(new THREE.Mesh(new THREE.PlaneGeometry(),material));
  disposeObjectTree(group);assert.equal(disposed,1);
});

test('static batching preserves mesh transforms and independently animated parts', () => {
  const group=new THREE.Group(),geometry=new THREE.BoxGeometry(),material=new THREE.MeshStandardMaterial();
  const animated=new THREE.Mesh(geometry,material);animated.position.set(-4,3,2);group.add(animated);
  for(let i=0;i<6;i++){const mesh=new THREE.Mesh(geometry,material);mesh.position.set(i*2,i%2,-i);mesh.rotation.z=i*.2;mesh.scale.set(1+i*.2,2,.7);group.add(mesh);}
  group.position.set(7,-2,3);group.rotation.y=.4;group.updateMatrixWorld(true);
  const before=new THREE.Box3().setFromObject(group);
  const expected=group.children.filter(child=>child!==animated).map(child=>child.matrixWorld.clone());
  const asset=optimizeStaticAsset({group,animated});group.updateMatrixWorld(true);
  const after=new THREE.Box3().setFromObject(group);
  // A batch uses a conservative aggregate AABB; compare actual transforms.
  assert(after.clone().expandByScalar(1e-6).containsBox(before));
  const batch=group.children.find(item=>item.isInstancedMesh),matrix=new THREE.Matrix4();
  expected.forEach((value,i)=>{batch.getMatrixAt(i,matrix);matrix.premultiply(batch.matrixWorld);value.elements.forEach((v,j)=>assert(Math.abs(v-matrix.elements[j])<1e-6));});
  assert.equal(animated.parent,group);assert.equal(animated.matrixAutoUpdate,true);
  assert.equal(asset.group.userData.staticBatching.drawCallsSaved,5);
  assert.equal(group.children.filter(item=>item.isInstancedMesh).length,1);
  animated.position.x=99;group.updateMatrixWorld(true);
  assert(new THREE.Box3().setFromObject(group).max.x>90);
  disposeObjectTree(group);
});

test('sibling batching retains moving parent frames and transparent sorting', () => {
  const group=new THREE.Group(),left=new THREE.Group(),right=new THREE.Group();group.add(left,right);
  const geometry=new THREE.BoxGeometry(),material=new THREE.MeshBasicMaterial(),glass=new THREE.MeshBasicMaterial({transparent:true,opacity:.5});
  for(const parent of [left,right])for(let i=0;i<3;i++){const mesh=new THREE.Mesh(geometry,material);mesh.position.x=i;parent.add(mesh);}
  const transparent=new THREE.Mesh(geometry,glass);left.add(transparent);
  optimizeStaticAsset({group,frames:[left,right]});
  assert.equal(left.parent,group);assert.equal(right.parent,group);assert.equal(transparent.parent,left);
  assert.equal(left.children.filter(item=>item.isInstancedMesh).length,1);
  assert.equal(right.children.filter(item=>item.isInstancedMesh).length,1);
  left.rotation.z=1;left.updateMatrixWorld(true);assert.equal(left.matrixAutoUpdate,true);
  disposeObjectTree(group);
});

test('graph replacement keys notice changed labels and rewired identical edge IDs', () => {
  const world={nodes:[{id:'a',name:'Study 01',position:[0,0,0]},{id:'b',name:'Study 02',position:[1,0,0]},{id:'c',name:'Study 03',position:[2,0,0]}],edges:[{id:'edge-1',a:'a',b:'b'}]};
  const original=graphLayoutKey(world);world.nodes[0].name='Revised Study';assert.notEqual(graphLayoutKey(world),original);
  const renamed=graphLayoutKey(world);world.edges[0].b='c';assert.notEqual(graphLayoutKey(world),renamed);
});

test('picking rejects an invisible object or invisible ancestor', () => {
  const group=new THREE.Group(),mesh=new THREE.Mesh();group.add(mesh);
  assert.equal(visibleInHierarchy(mesh),true);group.visible=false;assert.equal(visibleInHierarchy(mesh),false);
  group.visible=true;mesh.visible=false;assert.equal(visibleInHierarchy(mesh),false);
  mesh.visible=true;assert.equal(visibleInHierarchy(mesh),true);
});

test('foundry placement converts the displayed map plane into simulation coordinates', () => {
  const map=new THREE.Group();map.position.set(-16,8,-26);map.scale.setScalar(.24);map.rotation.y=.3;map.updateMatrixWorld(true);
  const expected=new THREE.Vector3(35,0,-21),displayed=map.localToWorld(expected.clone());
  const ray=new THREE.Ray(displayed.clone().add(new THREE.Vector3(0,30,0)),new THREE.Vector3(0,-1,0));
  const actual=pointOnMapPlane(ray,map);assert(actual.distanceTo(expected)<1e-8);
  const away=new THREE.Ray(displayed.clone().add(new THREE.Vector3(0,30,0)),new THREE.Vector3(0,1,0));
  assert.equal(pointOnMapPlane(away,map),null);
});
