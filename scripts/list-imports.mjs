import {build} from 'esbuild';
import {resolve} from 'node:path';

// Parse modules without executing them or resolving/importing their dependencies.
// Regex scanning cannot distinguish imports from text such as '#from-node'.
const paths=process.argv.slice(2).map(path=>resolve(path));
const result=await build({entryPoints:paths,bundle:false,write:false,metafile:true,format:'esm',outdir:'module-inspection-output',logLevel:'silent'});
const imports={};
for(const output of Object.values(result.metafile.outputs)){
  if(output.entryPoint)imports[resolve(output.entryPoint)]=output.imports.map(item=>item.path);
}
process.stdout.write(JSON.stringify(imports));
