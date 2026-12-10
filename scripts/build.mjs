import {mkdir,readFile,writeFile,rm,readdir} from 'node:fs/promises';
import {resolve,dirname,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {transform,version as minifierVersion} from 'esbuild';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const out=resolve(root,'dist-pages');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const manifest={version:1,minifier:{name:'esbuild',version:minifierVersion},files:{},totalSourceBytes:0,totalBytes:0,totalGzipBytes:0};
await rm(out,{recursive:true,force:true});
await mkdir(resolve(out,'vendor'),{recursive:true});

async function emit(sourcePath,outputPath=sourcePath){
  const input=await readFile(resolve(root,sourcePath));
  let output=input;
  const extension=extname(outputPath);
  if(extension==='.js'||extension==='.css'){
    const result=await transform(input.toString('utf8'),{
      loader:extension==='.css'?'css':'js',minify:true,
      ...(extension==='.js'?{format:'esm',target:'es2022',keepNames:true}:{}),
      legalComments:'inline',sourcefile:outputPath,
    });
    output=Buffer.from(result.code);
  }
  await mkdir(dirname(resolve(out,outputPath)),{recursive:true});
  await writeFile(resolve(out,outputPath),output);
  const gzipBytes=gzipSync(output,{level:9}).length;
  manifest.files[outputPath]={bytes:output.length,gzipBytes,sha256:hash(output),sourceBytes:input.length,sourceSha256:hash(input)};
  manifest.totalSourceBytes+=input.length;manifest.totalBytes+=output.length;manifest.totalGzipBytes+=gzipBytes;
}

for(const name of ['index.html','styles.css','app.js','.nojekyll','LICENSE'])await emit(name);
for(const name of (await readdir(resolve(root,'src'))).sort())if(name.endsWith('.js'))await emit(`src/${name}`);
for(const name of ['three.module.js','three.core.js'])await emit(`node_modules/three/build/${name}`,`vendor/${name}`);
await emit('node_modules/three/examples/jsm/controls/OrbitControls.js','vendor/OrbitControls.js');
await emit('node_modules/three/LICENSE','vendor/THREE-LICENSE.txt');
const pkg=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'));
await writeFile(resolve(out,'build.json'),JSON.stringify({project:pkg.name,version:pkg.version,commit:process.env.GITHUB_SHA||'local',three:pkg.dependencies.three,minifier:minifierVersion},null,2)+'\n');
await writeFile(resolve(out,'asset-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(`Built complete static application: ${manifest.totalSourceBytes.toLocaleString()} source bytes → ${manifest.totalBytes.toLocaleString()} served bytes (${manifest.totalGzipBytes.toLocaleString()} gzip estimate). Local module paths and dependency licenses retained.`);
