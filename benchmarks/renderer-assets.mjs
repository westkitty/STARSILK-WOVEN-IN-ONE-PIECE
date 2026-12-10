import {readFile,readdir,writeFile,mkdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import * as current from '../src/environments.js';
import {optimizeStaticAsset,disposeObjectTree,clothBudget} from '../src/render-resources.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const baseline=resolve(process.argv[2]||resolve(root,'../starsilk-sweep-baseline'));
const baselineDist=resolve(process.argv[3]||resolve(root,'../ui-sweep/baseline-dist'));
const original=await readFile(resolve(baseline,'src/environments.js'),'utf8');
const three=pathToFileURL(resolve(root,'node_modules/three/build/three.module.js')).href;
const before=await import('data:text/javascript;base64,'+Buffer.from(original.replace("'three'",JSON.stringify(three))).toString('base64'));
const names=['buildObservatory','buildAnchor','buildVessel','buildLoom','buildExhibition'];
const median=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
// Refresh final artifact hashes without rerunning timing samples during browser QA.
if(process.argv.includes('--payload-only')){
  const output=resolve(root,'benchmarks/renderer-assets.json');
  const report=JSON.parse(await readFile(output,'utf8'));
  report.payload.before=await payload(baselineDist);report.payload.after=await payload(resolve(root,'dist-pages'));
  report.payloadRefreshedAt=new Date().toISOString();
  report.payloadRefreshScope='Final built artifact hashes and sizes refreshed; previously recorded construction/batching timing samples are retained unchanged.';
  report.sourceHashes={};
  for(const file of ['src/renderer.js','src/render-resources.js','src/environments.js'])report.sourceHashes[file]=createHash('sha256').update(await readFile(resolve(root,file))).digest('hex');
  await writeFile(output,JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({payloadBytes:[report.payload.before.bytes,report.payload.after.bytes],gzipBytes:[report.payload.before.gzipBytes,report.payload.after.gzipBytes],sourceHashes:report.sourceHashes},null,2));
  process.exit(0);
}
function count(group){
  let objects=0,renderables=0,triangles=0,instances=0;const geometries=new Set(),materials=new Set();
  group.traverse(object=>{objects++;if(object.geometry){renderables++;geometries.add(object.geometry);if(object.isMesh)triangles+=(object.geometry.index?.count||object.geometry.attributes.position.count)/3*(object.isInstancedMesh?object.count:1);}if(object.isInstancedMesh)instances+=object.count;for(const m of object.material?(Array.isArray(object.material)?object.material:[object.material]):[])materials.add(m);});
  return{objects,renderables,geometries:geometries.size,materials:materials.size,triangles,instances};
}
const batching={};
for(const name of names){const old=before[name](),next=optimizeStaticAsset(current[name]());batching[name]={before:count(old.group),after:count(next.group),batched:next.group.userData.staticBatching};disposeObjectTree(old.group);disposeObjectTree(next.group);}
function construct(all){const start=performance.now(),assets=all?names.map(name=>before[name]()):[optimizeStaticAsset(current.buildObservatory())],elapsed=performance.now()-start;const totals=assets.map(asset=>count(asset.group));for(const asset of assets)disposeObjectTree(asset.group);return{elapsed,assets:totals};}
for(let i=0;i<2;i++){construct(true);construct(false);}
const startupBefore=[],startupAfter=[];let initialBefore,initialAfter;
for(let i=0;i<9;i++){
  if(i%2){initialAfter=construct(false);initialBefore=construct(true);}else{initialBefore=construct(true);initialAfter=construct(false);}
  startupBefore.push(initialBefore.elapsed);startupAfter.push(initialAfter.elapsed);
}
async function payload(directory){
  const files={};async function walk(folder){for(const item of await readdir(folder,{withFileTypes:true})){const path=resolve(folder,item.name);if(item.isDirectory())await walk(path);else if(!['build.json','asset-manifest.json'].includes(item.name)){const bytes=await readFile(path),name=path.slice(directory.length+1);files[name]={bytes:bytes.length,gzipBytes:gzipSync(bytes,{level:9}).length,sha256:createHash('sha256').update(bytes).digest('hex')};}}}
  await walk(directory);return{files,bytes:Object.values(files).reduce((n,f)=>n+f.bytes,0),gzipBytes:Object.values(files).reduce((n,f)=>n+f.gzipBytes,0)};
}
const report={
  benchmark:'Renderer asset construction, static object batching and production payload',
  baselineCommit:execFileSync('git',['-C',baseline,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),
  runtime:{node:process.version,platform:process.platform,arch:process.arch},
  scope:'CPU construction and asset-byte measurements; renderable counts are potential submissions, not measured GPU FPS.',
  startup:{beforeAssets:5,afterAssets:1,beforeMedianMs:median(startupBefore),afterMedianMs:median(startupAfter),beforeSamplesMs:startupBefore,afterSamplesMs:startupAfter,before:initialBefore.assets,after:initialAfter.assets},
  batching,
  clothBudgets:{before:{width:1024,height:1536,segmentsX:64,segmentsY:64,mipmaps:true},low:clothBudget('low'),medium:clothBudget('medium'),high:clothBudget('high'),dynamicMipmaps:false,productionUploadMaximumHz:20,exportResolutionUnchanged:true},
  payload:{before:await payload(baselineDist),after:await payload(resolve(root,'dist-pages')),scope:'All distributable application files excluding diagnostic manifests/build identity; gzip is a level9 per-file estimate, not a network transfer measurement.'},
};
const output=resolve(root,'benchmarks/renderer-assets.json');await mkdir(dirname(output),{recursive:true});await writeFile(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({startup:report.startup.beforeMedianMs+' → '+report.startup.afterMedianMs,payloadBytes:[report.payload.before.bytes,report.payload.after.bytes],gzipBytes:[report.payload.before.gzipBytes,report.payload.after.gzipBytes],renderables:Object.fromEntries(Object.entries(batching).map(([name,v])=>[name,[v.before.renderables,v.after.renderables]]))},null,2));
