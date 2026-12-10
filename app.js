import {STEP,PHASES,DEMOS,LIMITS,createWorld,addNode,connect,setEdgeActive,removeEdge,updateNode,dispatch,stepWorld,findRoute,metrics,cloneWorld,validateWorld,compareWorlds,advanceManual} from './src/simulation.js';
import {createTextile,regenerateTextile,manufacture,appendTrafficJourneys,drawTextile,motifAt,motifsForJourney,setCell,validateTextile} from './src/textile.js';
import {CANON_EXHIBITS} from './src/canon.js';
import {UniverseRenderer} from './src/renderer.js';
import {SoundSystem} from './src/audio.js';
import {createPacket,validatePacket,assertPacketCapacity,saveSlot,loadSlot,listSlots,deleteSlot,autosave,recoverAutosave,getStorageStatus} from './src/storage.js';
import {renderPanel,renderDialog,renderCrossingSelection} from './src/panels.js';

const $=s=>document.querySelector(s);
const names={system:['II / ORBITAL OBSERVATION','A world, already living.','Connection changes the journeys that can reach this place. Its existence was never in question.'],observatory:['I / THE GRAND OBSERVATORY','Woven in One Piece','An instrument for making distant lives reachable.'],all:['II / LIVING COSMIC CARTOGRAPHY','The All','These worlds already exist. What happens between them is yours to change.'],foundry:['III / THE ANCHOR FOUNDRY','Make a connection.','Choose two anchors. Align, commission, and let a journey become possible.'],network:['IV / THE LIVING NETWORK','A thousand reasons to go.','Every moving signal is a persistent vessel with somewhere to be.'],journey:['V / THE TRAVELER’S JOURNEY','The distance, inhabited.','One vessel. One valid route. Every phase of the passage.'],archive:['VI / THE ARCHIVE OF ABSENCE','What cannot be reached.','The absence of a route is not the absence of a world.'],loom:['VII / THE COSMIC LOOM','Relationships, made tangible.','Ordinary threads. Extraordinary distances. Every crossing has a source.'],exhibition:['VII / THE EXHIBITION OF THE ALL','A world within the weave.','Stand beneath the journeys you made possible. Select a motif to return.'],threads:['VII / THE THREADS','Over. Under. Remember.','The structure is real. Every thread crossing comes from the persistent draft.']};
const phaseText={'lock-on':'The target anchor is acquired. The corridor is reserved.','launch':'The Hookshot deploys. A physical line extends toward the target.','mag-lock':'The clamp closes. This vessel is committed to its reserved leg.','tension':'The reel tensions the line before transit.','transit':'The vessel follows its operational connection.','arrival':'The destination anchor is reached.','release':'The magnetic clamp disengages.','retraction':'The line returns to the reel.','reorientation':'The vessel prepares for its next valid destination.',waiting:'A departure needs a valid route and available capacity.',completed:'This journey has arrived. Its record can now become a woven motif.'};
let world=createWorld('woven',73),art=createTextile(world),collection=[],comparison=null,slots=[];art.paused=true;
let ui={mode:'observatory',selectedNode:world.nodes[0]?.id,selectedEdge:world.edges[0]?.id,selectedVessel:world.vessels[0]?.id,archiveIndex:0,archiveEnvironment:CANON_EXHIBITS[0].environment,unwoven:false,layers:{celestial:true,anchors:true,routes:true,traffic:true,labels:true},camera:'exterior',freeCamera:false,selectedMotif:null,artEdit:false,scale:'all',placing:false,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,intensity:.85,quality:'auto',volumes:{music:.08,ambience:.18,effects:.3},collapsed:false,paused:false,speed:1};
let renderer=null,renderError=null,undoStack=[],redoStack=[],presentation=null,lastArrivalCount=0,toastUntil=0,previousTime=performance.now(),accumulator=0,lastUi=0,saveElapsed=0,storageBusy=false,hasInteracted=false,activeDialog='',archiveAttemptResult='',namedSaveBusy=false,dialogOpener=null,graphicsSuspended=false,pauseBeforeGraphicsLoss=false,persistentEditVersion=0,lastSavedStamp='',lastPanelMode='',previewCanvas=null,previewStamp='',previewVisible=true,selectionMarkup='',collectionInspection=null;
const sound=new SoundSystem();
const clone=x=>JSON.parse(JSON.stringify(x));
function notice(message,duration=5000){$('#toast').textContent=message;$('#toast').hidden=false;toastUntil=performance.now()+duration;}
function state(){return{world,art,collection,comparison,slots,ui,archiveAttemptResult,undoCount:undoStack.length,redoCount:redoStack.length,storage:getStorageStatus()};}
function preferences(value=ui){return{reducedMotion:value.reducedMotion,intensity:value.intensity,quality:value.quality,volumes:value.volumes,viewMode:value.mode};}
function packet(){return createPacket(world,art,collection,preferences());}
// History entries share only detached, private artwork snapshots. Live objects never reuse them.
const artworkHistory = new WeakMap(), objectIds = new WeakMap();
let nextObjectId = 1;
const uiWork = {domWrites:0,captionBuilds:0,panelBuilds:0,previewDraws:0,previewSkips:0,selectionPatches:0,historyCopies:0,historyCacheHits:0,autosaveWrites:0,autosaveSkips:0};
const objectId = value => {if(!value||typeof value!=='object')return 0;if(!objectIds.has(value))objectIds.set(value,nextObjectId++);return objectIds.get(value);};
const artVersion = value => value ? `${value.revision}|${value.manufactured}|${value.fraction}|${value.paused}|${value.title}|${JSON.stringify(value.config)}` : '';
function snapshotArt(value){if(!value)return null;const version=artVersion(value),cached=artworkHistory.get(value);if(cached?.version===version){uiWork.historyCacheHits++;return cached.snapshot;}const snapshot=clone(value);artworkHistory.set(value,{version,snapshot});uiWork.historyCopies++;return snapshot;}
function captureEdit(){return{world:cloneWorld(world),art:snapshotArt(art),collection:collection.map(snapshotArt)};}
function pushUndo(snapshot){undoStack.push(snapshot);if(undoStack.length>16)undoStack.shift();}
function remember(){pushUndo(captureEdit());redoStack=[];}
function resetClock(){previousTime=performance.now();accumulator=0;}
function clearCrossing(){ui.selectedMotif=null;ui.artEdit=false;ui.placing=false;ui.liveWeave=false;if(renderer)renderer.placementMode=false;}
function restoreEdit(snapshot){presentation=null;$('#presentation-banner').hidden=true;ui.exhibitionReveal=1;ui.exhibitionTransport=1;world=validateWorld(snapshot.world);art=snapshot.art?validateTextile(snapshot.art):createTextile(world);collection=snapshot.collection.map(validateTextile);clearCrossing();fixSelection();lastArrivalCount=world.totalArrivals||0;resetClock();renderer?.invalidate();renderInstruments();}
function fixSelection(){if(!world.nodes.some(n=>n.id===ui.selectedNode))ui.selectedNode=world.nodes[0]?.id;if(!world.edges.some(e=>e.id===ui.selectedEdge))ui.selectedEdge=world.edges[0]?.id;if(!world.vessels.some(v=>v.id===ui.selectedVessel))ui.selectedVessel=world.vessels[0]?.id;}
function change(action){
 const before=captureEdit(),priorUi=clone(ui);
 try{action();pushUndo(before);redoStack=[];hasInteracted=true;renderInstruments();return true;}
 catch(error){world=before.world;art=before.art?validateTextile(before.art):null;collection=before.collection.map(validateTextile);ui=priorUi;fixSelection();renderer?.invalidate();renderInstruments();notice(error.message);return false;}
}
const live={clock:$('#clock'),pause:$('#pause-button'),status:$('#status-text'),caption:$('#journey-caption')};
live.caption.innerHTML=`<span class="eyebrow" data-caption="identity"></span><strong data-caption="phase"></strong><div class="phase-rail" role="img">${PHASES.map(()=>'<i></i>').join('')}</div><p><span data-caption="description"></span><br><span data-caption="destination"></span></p>`;
uiWork.captionBuilds++;
for(const key of ['identity','phase','description','destination'])live[key]=live.caption.querySelector(`[data-caption="${key}"]`);
live.captionRail=live.caption.querySelector('.phase-rail');live.captionPhases=[...live.captionRail.children];
let bindings={stats:[],fields:[],rails:[],arrivals:[],edge:[],progress:[],bars:[],tracks:[]};
const textIfChanged=(el,value)=>{if(el&&el.textContent!==String(value)){el.textContent=String(value);uiWork.domWrites++;}};
const attrIfChanged=(el,name,value)=>{if(el&&el.getAttribute(name)!==String(value)){el.setAttribute(name,String(value));uiWork.domWrites++;}};
const previewObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const entry of entries)if(entry.target===previewCanvas){previewVisible=entry.isIntersecting;if(previewVisible)renderWeavePreview();}},{root:$('#workspace')}):null;
function bindPanel(){const panel=$('#panel-content'),all=s=>[...panel.querySelectorAll(s)];bindings={stats:all('[data-stat]'),fields:all('[data-vessel-field]'),rails:all('.phase-rail'),arrivals:all('[data-vessel-arrivals]'),edge:all('[data-edge-status]'),progress:all('[data-weave-progress]'),bars:all('[data-weave-bar]'),tracks:all('[role="progressbar"]'),archive:panel.querySelector('[data-action="weave-archive"]'),selection:panel.querySelector('#crossing-selection')};selectionMarkup=bindings.selection?.innerHTML||'';bindPreview(panel.querySelector('#weave-preview'));}
function renderInstruments(){
 const content=$('#panel-content'),same=lastPanelMode===ui.mode,scroll=same?content.parentElement.scrollTop:0,focus=same&&content.contains(document.activeElement)?document.activeElement:null;
 const focusId=focus?.id,focusAction=focus?.dataset.action,focusIndex=focusAction?[...content.querySelectorAll(`[data-action="${CSS.escape(focusAction)}"]`)].indexOf(focus):-1;
 const open=same?new Map([...content.querySelectorAll('details')].map(d=>[d.querySelector('summary')?.textContent,d.open])):null;
 content.innerHTML=renderPanel(ui.mode,state());uiWork.panelBuilds++;lastPanelMode=ui.mode;
 if(open)for(const d of content.querySelectorAll('details')){const key=d.querySelector('summary')?.textContent;if(open.has(key))d.open=open.get(key);}
 bindPanel();filterWorldSearch();updateLiveUi();renderWeavePreview();
 const nextFocus=focusId?content.querySelector('#'+CSS.escape(focusId)):focusAction?[...content.querySelectorAll(`[data-action="${CSS.escape(focusAction)}"]`)][focusIndex]:null;
 nextFocus?.focus({preventScroll:true});content.parentElement.scrollTop=scroll;
}
function filterWorldSearch(){const q=(ui.search||'').toLowerCase();for(const el of document.querySelectorAll('[data-search-name]'))el.hidden=!el.dataset.searchName.toLowerCase().includes(q);}
function mode(next,{instant=false}={}){if(!names[next])return;ui.mode=next;ui.collapsed=next==='observatory';$('#intro').hidden=next!=='observatory';$('#scene-heading').hidden=next==='observatory';const [k,t,d]=names[next];$('#scene-kicker').textContent=k;$('#scene-title').textContent=t;$('#scene-description').textContent=d;$('#panel-title').textContent={all:'Atlas & instruments',foundry:'Infrastructure',network:'Traffic control',journey:'Journey manifest',archive:'Historical observations',loom:'The weaving instrument',exhibition:'Your collection',threads:'Crossing inspection'}[next]||'Instruments';document.body.dataset.mode=next;$('#workspace').hidden=ui.collapsed;$('#reopen').hidden=next==='observatory'||!ui.collapsed;$('#journey-caption').hidden=next!=='journey';document.querySelectorAll('#mode-nav button').forEach(b=>{const active=b.dataset.mode===(['exhibition','threads'].includes(next)?'loom':next==='system'?'all':next);b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});renderer?.setMode(next,instant);if(next==='journey'){renderer?.setJourneyCamera(ui.camera);if(innerWidth<700){ui.collapsed=true;$('#workspace').hidden=true;$('#reopen').hidden=false;}}renderInstruments();}
function setDemo(id){if(!DEMOS.some(d=>d.id===id))return;remember();world=createWorld(id,73);art=createTextile(world);art.paused=true;comparison=null;clearCrossing();ui.search='';resetClock();fixSelection();ui.selectedNode=world.nodes[0]?.id;ui.selectedEdge=world.edges[0]?.id;ui.selectedVessel=world.vessels[0]?.id;ui.paused=false;ui.speed=1;$('#speed').value='1';lastArrivalCount=0;presentation=null;$('#presentation-banner').hidden=true;renderer&&(renderer.lastGraph='',renderer.lastTextile='');renderer?.setComparison(null);ui.exhibitionReveal=1;ui.exhibitionTransport=1;hasInteracted=true;closeDialog();mode(id==='first'?'foundry':'all');notice(id==='first'?'The destination is inhabited. The vessel is waiting. Commission the first corridor.':`${DEMOS.find(d=>d.id===id).title} is ready to edit.`);}
function openDialog(kind){const dialog=$('#dialog');if(!dialog.open)dialogOpener=document.activeElement;activeDialog=kind;$('#dialog-content').innerHTML=renderDialog(kind,state());dialog.setAttribute('aria-labelledby','dialog-title');const title=$('#dialog-content h2');if(title)title.id='dialog-title';if(!dialog.open)dialog.showModal();}
function closeDialog(){activeDialog='';if($('#dialog').open)$('#dialog').close();}
$('#dialog').addEventListener('close',()=>{activeDialog='';if(dialogOpener?.isConnected)dialogOpener.focus({preventScroll:true});dialogOpener=null;});
async function refreshSlots(){slots=await listSlots();return slots;}
async function saveCurrent(){if(namedSaveBusy)return;namedSaveBusy=true;const button=$('#dialog [data-action="save"]');if(button)button.disabled=true;try{const title=$('#save-title')?.value?.trim()||`${DEMOS.find(d=>d.id===world.demo)?.title||'Configuration'} · ${slots.length+1}`;const id=`save-${crypto.randomUUID()}`;await saveSlot(id,packet(),title);await refreshSlots();notice('Configuration and textile saved.');if(activeDialog==='slots'&&$('#dialog').open)openDialog('slots');}catch(e){notice(e.message,8000);}finally{namedSaveBusy=false;if(button?.isConnected)button.disabled=false;}}
function importSession(input,{restoreView=false,undoable=false}={}){const p=validatePacket(input),nextArt=p.art||createTextile(p.world),nextUi={...ui,...p.preferences,volumes:{...ui.volumes,...p.preferences.volumes},mode:ui.mode},nextMode=restoreView&&names[p.preferences.viewMode]?p.preferences.viewMode:ui.mode;assertPacketCapacity({schemaVersion:1,world:p.world,art:nextArt,collection:p.collection,preferences:preferences({...nextUi,mode:nextMode})});if(undoable)remember();else{undoStack=[];redoStack=[];}presentation=null;$('#presentation-banner').hidden=true;world=p.world;art=nextArt;collection=p.collection;ui=nextUi;comparison=null;clearCrossing();ui.search='';fixSelection();lastArrivalCount=world.totalArrivals||0;resetClock();renderer?.invalidate();renderer?.setQuality(ui.quality);renderer?.setComparison(null);ui.exhibitionReveal=1;ui.exhibitionTransport=1;sound.setVolumes(ui.volumes);document.body.classList.toggle('low-stimulation',ui.intensity<.5);if(restoreView&&names[p.preferences.viewMode])mode(p.preferences.viewMode,{instant:true});else renderInstruments();return p;}
function downloadBlob(blob,filename){const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function exportSession(){downloadBlob(new Blob([JSON.stringify(packet())],{type:'application/json'}),'Starsilk_Woven_Configuration.json');notice('Configuration exported with network, journeys, textile and collection.');}
function exportTextile(){if(!art||art.manufactured===0){notice('Produce at least one crossing before exporting the textile.');return;}const canvas=document.createElement('canvas');canvas.width=Math.min(3072,Math.floor(4608*art.config.columns/art.config.rows));canvas.height=Math.round(canvas.width*art.config.rows/art.config.columns);drawTextile(canvas,art);canvas.toBlob(blob=>{if(blob)downloadBlob(blob,'Starsilk_Woven_Textile.png');},'image/png');notice(`Exported the ${art.manufactured.toLocaleString()} crossings actually manufactured.`);}
function weaveOptions(){const read=(id,defaultValue)=>$('#'+id)?.value??defaultValue;return{...art.config,structure:read('weave-structure',art.config.structure),material:read('weave-material',art.config.material),mode:read('weave-mode',art.config.mode),warpColor:read('weave-warp',art.config.warpColor),weftColor:read('weave-weft',art.config.weftColor),accentColor:read('weave-accent',art.config.accentColor),tension:Number(read('weave-tension',art.config.tension)),spacing:Number(read('weave-spacing',art.config.spacing)),region:read('weave-region','all'),title:read('weave-title',art.title)};}
function admitArtwork(candidate,label='The new draft'){try{assertPacketCapacity({schemaVersion:1,world,art:candidate,collection,preferences:preferences()});return candidate;}catch(error){throw new Error(`${label} cannot fit this configuration. ${error.message} Export or remove an older collection work first.`);}}
function generateWeave(options=null){const opts=options||weaveOptions();if(opts.mode==='comparative'&&!comparison){notice('Choose a saved configuration to compare before making a comparative textile.');return;}if(!change(()=>{art=admitArtwork(regenerateTextile(world,art,opts,comparison));art.paused=false;ui.selectedMotif=null;renderer&&(renderer.lastTextile='');}))return;notice(opts.mode==='traffic'&&!world.arrivals.length?'There are no completed journeys to record. The ground weave contains no invented arrivals.':'The draft is set. The shuttle is producing individual crossings.');}
function bindPreview(canvas){
 if(previewCanvas===canvas)return;previewObserver?.disconnect();previewCanvas=canvas;previewStamp='';previewVisible=true;
 if(!canvas)return;attrIfChanged(canvas,'aria-label','Manufactured textile. Select a crossing to inspect its recorded origin.');
 canvas.addEventListener('click',e=>{const r=canvas.getBoundingClientRect();if(r.width&&r.height)selectMotif((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height,-1);});
 canvas.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectCell(Number($('#motif-column')?.value||0),Number($('#motif-row')?.value||0));}});
 previewObserver?.observe(canvas);
}
function renderWeavePreview(){
 const canvas=previewCanvas;if(!canvas||!art)return;
 if(document.hidden||ui.collapsed||!previewVisible||document.body.classList.contains('view-only')){uiWork.previewSkips++;return;}
 const highlight=ui.selectedMotif?.journeyId||null,key=`${objectId(art)}|${art.revision}|${art.manufactured}|${art.total}|${JSON.stringify(art.config)}|${highlight}|${canvas.width}|${canvas.height}`;
 if(previewStamp===key){uiWork.previewSkips++;return;}
 drawTextile(canvas,art,{incremental:true,highlightJourney:highlight});previewStamp=key;uiWork.previewDraws++;
}
function patchCrossing(updateCoordinates=true){
 const slot=bindings.selection;if(!slot)return;
 const markup=renderCrossingSelection(ui.mode,state());if(markup!==selectionMarkup){slot.innerHTML=markup;selectionMarkup=markup;uiWork.selectionPatches++;}
 if(updateCoordinates){const col=$('#motif-column'),row=$('#motif-row');if(col)col.value=ui.selectedMotif?.col??ui.selectedMotif?.column??0;if(row)row.value=ui.selectedMotif?.row??0;}
}
function selectCell(col,row){
 if(!art)return;if(!Number.isInteger(col)||!Number.isInteger(row)||col<0||row<0||col>=art.config.columns||row>=art.config.rows){notice('Choose whole column and row numbers within the displayed textile.');return;}
 if(ui.artEdit&&art.config.mode==='free'){change(()=>{setCell(art,col,row);ui.selectedMotif={...motifAt(art,col,row),col,row};renderer&&(renderer.lastTextile='');});}
 else{ui.selectedMotif={...motifAt(art,col,row),col,row};if(ui.selectedMotif.edgeId)ui.selectedEdge=ui.selectedMotif.edgeId;if(ui.selectedMotif.nodeId)ui.selectedNode=ui.selectedMotif.nodeId;patchCrossing();updateLiveUi();renderWeavePreview();}
}
function inspectCollection(index){
 const source=collection[index];if(!source)return false;
 if(collectionInspection?.source===source&&collectionInspection.art===art&&collectionInspection.version===artVersion(art))return true;
 const admitted=admitArtwork(source,'The selected artwork');art=validateTextile(admitted);collectionInspection={source,art,version:artVersion(art)};ui.selectedMotif=null;renderer&&(renderer.lastTextile='');return true;
}
function selectMotif(x,y,index=-1){if(!Number.isFinite(x)||!Number.isFinite(y))return;if(index>=0){try{if(!inspectCollection(index))return;}catch(error){notice(error.message,9000);return;}}selectCell(Math.min(art.config.columns-1,Math.floor(x*art.config.columns)),Math.min(art.config.rows-1,Math.floor(y*art.config.rows)));}
function admitWorld(candidate){try{assertPacketCapacity({schemaVersion:1,world:candidate,art,collection,preferences:preferences()});return validateWorld(candidate);}catch(error){throw new Error(`The captured source could not replace this configuration. ${error.message} Export or remove an older collection work first.`);}}

function returnToJourney(){
 const motif=ui.selectedMotif;if(!motif){notice('Select a woven motif first.');return;}
 if(!motif.journeyId&&!motif.vesselId&&!motif.nodeId&&!motif.edgeId){notice('This crossing belongs to the ground weave and has no recorded journey.');return;}
 const snap=art.source.worldSnapshot;
 const arrival=motif.journeyId?snap.arrivals?.find(a=>a.id===motif.journeyId):snap.arrivals?.find(a=>a.vesselId===motif.vesselId);
 const vid=motif.vesselId||arrival?.vesselId;
 const liveArrival=arrival&&world.arrivals.find(a=>a.id===arrival.id);
 const sameArrival=arrival&&liveArrival&&['id','vesselId','origin','destination','time','category','units'].every(k=>arrival[k]===liveArrival[k])&&JSON.stringify(arrival.route)===JSON.stringify(liveArrival.route);
 let v=sameArrival?world.vessels.find(v=>v.id===vid):null;
 if(!v&&snap){
  const restored=admitWorld(snap);remember();world=restored;comparison=null;presentation=null;$('#presentation-banner').hidden=true;fixSelection();lastArrivalCount=world.totalArrivals||0;resetClock();v=world.vessels.find(v=>v.id===vid);renderer&&(renderer.lastGraph='');renderer?.setComparison(null);hasInteracted=true;
 }
 if(v){ui.selectedVessel=v.id;ui.selectedNode=arrival?.destination||v.destination;mode('journey');notice(`Following ${v.id} from recorded journey ${arrival?.id||motif.journeyId||''}. ${sameArrival?'Its completed record remains attached.':'The captured configuration is active; Undo returns to the previous configuration.'}`,8000);}
 else if(motif.edgeId){ui.selectedEdge=motif.edgeId;mode('network');notice('This topology motif records a corridor. Dispatch a vessel to give it a journey.');}
 else if(motif.nodeId){ui.selectedNode=motif.nodeId;mode('all');renderer?.focusNode(world,motif.nodeId);}
 else notice('This crossing belongs to the ground weave and has no recorded journey.');
}
function admitInstallation(title=art.title){
 const candidate={...art,title},index=collection.findIndex(a=>a.id===art.id),proposed=[...collection];if(index>=0)proposed[index]=candidate;else proposed.push(candidate);
 try{assertPacketCapacity({schemaVersion:1,world,art:candidate,collection:proposed,preferences:preferences()});proposed[index>=0?index:proposed.length-1]=validateTextile(candidate);return proposed;}
 catch(error){throw new Error(`This textile could not be installed. ${error.message} Export the current work or remove an older collection work first.`);}
}
function archiveArt(){
 if(art.manufactured<art.total){notice('Finish manufacturing this textile before installing it.');return;}
 if(collection.length>=12&&!collection.some(a=>a.id===art.id)){notice('The collection holds 12 works. Export a configuration before removing an older work.');return;}
 const title=$('#weave-title')?.value?.trim()||art.title,admitted=admitInstallation(title);
 remember();art.title=title;collection=admitted;hasInteracted=true;mode('exhibition');notice('Installed. Its network configuration and journey identities remain attached.');
}
function startPresentation(){
 if(collection.length>=12){notice('The exhibition holds 12 works. Save or export a configuration, then remove one work before creating a new presentation.');return;}
 const origin=world.nodes.find(n=>n.id===ui.selectedNode&&n.status==='operational')||world.nodes[0],destination=world.nodes.find(n=>n.id!==origin?.id&&findRoute(world,origin?.id,n.id).length>1);
 if(!destination){notice('No eligible connected destination exists. Commission a corridor before beginning the presentation.');return;}
 let v;
 if(world.vessels.length<LIMITS.vessels)v=dispatch(world,origin.id,destination.id,'passenger',{repeat:false});
 else v=world.vessels.find(v=>!v.manual&&v.phase!=='completed'&&!world.arrivals.some(a=>a.id===v.journeyId)&&(v.committed||findRoute(world,v.currentNode,v.destination).length>1));
 if(!v){notice('All vessel places are occupied and no eligible departure is available yet. Resume the network, then begin the presentation.');return;}
 ui.selectedVessel=v.id;ui.camera='chase';ui.paused=false;resetClock();ui.speed=1;$('#speed').value='1';presentation={stage:'depart',vesselId:v.id,journeyId:v.journeyId,t:0,arrival:null};$('#presentation-banner').hidden=false;$('#presentation-text').textContent='I / A REAL DEPARTURE';mode('journey');
}
function cancelPresentation(){presentation=null;ui.exhibitionReveal=1;ui.exhibitionTransport=1;$('#presentation-banner').hidden=true;notice('Free observation restored. The network continues.');}
function tickPresentation(dt){if(!presentation||ui.paused)return;const p=presentation;p.t+=dt;const goto=(stage,label,nextMode)=>{p.stage=stage;p.t=0;$('#presentation-text').textContent=label;if(nextMode)mode(nextMode,{instant:ui.reducedMotion});};if(p.stage==='depart'){const arrival=world.arrivals.find(a=>a.id===p.journeyId&&a.vesselId===p.vesselId);if(arrival){p.arrival=arrival;ui.camera='arrival';goto('arrival','II / SOMEWHERE, IT ARRIVED');}}
  else if(p.stage==='arrival'&&p.t>5){goto('region','III / ONE ARRIVAL, WITHIN THE ALL','all');renderer?.focusNode(world,p.arrival.destination);}
  else if(p.stage==='region'&&p.t>5){goto('all','IV / THE CONNECTIONS YOU MADE');renderer?.resetCamera();}
  else if(p.stage==='all'&&p.t>6)goto('observatory','V / THE INSTRUMENT REMEMBERS','observatory');
  else if(p.stage==='observatory'&&p.t>6){try{art=admitArtwork(createTextile(world,{...art.config,mode:'traffic',title:'Woven in One Piece',journeyIds:[p.arrival.id]}));}catch(error){cancelPresentation();notice(error.message,12000);return;}art.paused=false;goto('weaving','VI / EACH CROSSING, MANUFACTURED','loom');}
  else if(p.stage==='weaving'&&art.manufactured>art.total*.38){goto('threads','VII / OVER. UNDER. REMEMBER.','threads');}
  else if(p.stage==='threads'&&art.manufactured===art.total&&p.t>5){try{if(collection.length>=12&&!collection.some(a=>a.id===art.id))throw new Error('The exhibition holds 12 works. Export this completed textile or remove an older work first.');collection=admitInstallation();}catch(error){cancelPresentation();notice(error.message,12000);return;}ui.exhibitionReveal=0;ui.exhibitionTransport=0;goto('exhibition','VIII / THE CARRIER RECEIVES A JOURNEY','exhibition');ui.selectedMotif={journeyId:p.arrival.id,vesselId:p.vesselId,nodeId:p.arrival.destination};renderInstruments();}
  else if(p.stage==='exhibition'){ui.exhibitionTransport=ui.reducedMotion?1:Math.min(1,p.t/3);ui.exhibitionReveal=ui.reducedMotion?1:Math.max(0,Math.min(1,(p.t-3)/6));$('#presentation-text').textContent=p.t<3&&!ui.reducedMotion?'VIII / THE CARRIER RECEIVES A JOURNEY':'IX / WOVEN IN ONE PIECE';if(p.t>13){presentation=null;$('#presentation-banner').hidden=true;notice('Select a motif in the tapestry, then Return to its journey. The relationship remains reversible.',10000);}}
 }

async function action(name,button){hasInteracted=true;try{switch(name){
 case'mode':mode(button.dataset.mode);break;
 case'show-instruments':if(ui.mode==='observatory')mode('all');ui.collapsed=false;$('#workspace').hidden=false;$('#reopen').hidden=true;$('#workspace').focus({preventScroll:true});renderWeavePreview();break;
 case'first':setDemo('first');break;
 case'load-demo':setDemo(button.dataset.id);break;
 case'reset-demo':if(confirm('Reset this experimental configuration? Your saved slots and exhibition collection are preserved.'))setDemo(world.demo);break;
 case'demos':openDialog('demos');break;
 case'settings':openDialog('settings');break;
 case'help':openDialog('help');break;
 case'collapse':ui.collapsed=!ui.collapsed;$('#workspace').hidden=ui.collapsed;$('#reopen').hidden=!ui.collapsed;if(!ui.collapsed){renderWeavePreview();$('#workspace').focus({preventScroll:true});}else $('#reopen').focus({preventScroll:true});break;
 case'pause':if(graphicsSuspended){notice('Graphics are restoring. Resume after the context is available.');break;}ui.paused=!ui.paused;resetClock();updateLiveUi();break;
 case'step':ui.paused=true;resetClock();stepSimulation();updateLiveUi();renderWeavePreview();break;
 case'reset-camera':renderer?.resetCamera();break;
 case'fullscreen':if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen();break;
 case'observation':document.body.classList.toggle('view-only');closeDialog();notice('Press H or Escape to restore controls.');break;
 case'sound':{const status=sound.getStatus();if(status.unlocked&&!status.muted){sound.setMuted(true);$('#sound-button').setAttribute('aria-label','Enable sound');notice('Silence.');}else{const started=await sound.unlock();if(!started){notice(sound.getStatus().lastError||'Audio could not start in this browser.');break;}sound.setMuted(false);sound.setVolumes(ui.volumes);$('#sound-button').setAttribute('aria-label','Mute sound');notice('Sound enabled. Separate levels are in Settings.');}break;}
 case'connect':{const a=$('#from-node')?.value,b=$('#to-node')?.value,capacity=Number($('#corridor-capacity')?.value||3);change(()=>{ui.selectedEdge=connect(world,a,b,{capacity}).id;});break;}
 case'add-node':{const p=[Number($('#node-x')?.value||0),Number($('#node-y')?.value||0),Number($('#node-z')?.value||0)];change(()=>{const n=addNode(world,{name:$('#node-name')?.value||undefined,position:p,environment:$('#node-environment')?.value||'station',capacity:Number($('#new-node-capacity')?.value||6)});ui.selectedNode=n.id;});break;}
 case'place-toggle':ui.placing=!ui.placing;if(renderer)renderer.placementMode=ui.placing;notice(ui.placing?'Select an empty location in the construction plane. Coordinate fields remain available.':'Placement finished.');renderInstruments();break;
 case'node-update':change(()=>updateNode(world,ui.selectedNode,{capacity:Number($('#node-capacity')?.value||6),maintenance:!!$('#node-maintenance')?.checked}));break;
 case'scale':{ui.scale=button.dataset.scale;const n=world.nodes.find(n=>n.id===ui.selectedNode)||world.nodes[0];if(ui.scale==='system'){mode('system');}else if(ui.scale==='anchor'){mode('foundry');}else{mode('all');if(ui.scale==='all')renderer?.resetCamera();else if(n){const near=ui.scale==='region'?world.nodes.filter(x=>x.region===n.region):[n];const center=near.reduce((p,x)=>p.map((v,i)=>v+x.position[i]/near.length),[0,0,0]);const d=ui.scale==='region'?44:17;renderer?.moveCamera([center[0]+d,center[1]+d*.8,center[2]+d],center);}}break;}
 case'visit-node':mode('system');break;
 case'follow-node':{const v=world.vessels.find(v=>v.currentNode===ui.selectedNode||v.nextNode===ui.selectedNode||v.destination===ui.selectedNode);if(v){ui.selectedVessel=v.id;ui.camera='chase';mode('journey');}else notice('No journey currently serves this anchor. Dispatch one from the Living Network.');break;}
 case'node-select':ui.selectedNode=button.dataset.id;renderer?.focusNode(world,ui.selectedNode);renderInstruments();break;
 case'edge-select':ui.selectedEdge=button.dataset.id;renderInstruments();break;
 case'edge-toggle':{const id=button.dataset.id||ui.selectedEdge,e=world.edges.find(e=>e.id===id);if(e)change(()=>setEdgeActive(world,id,e.status!=='operational'));break;}
 case'edge-remove':{const id=button.dataset.id||ui.selectedEdge;change(()=>removeEdge(world,id));notice('New departures are closed. Any magnetically committed vessel finishes its leg before retirement.');break;}
 case'dispatch':change(()=>{const a=$('#dispatch-from')?.value||ui.selectedNode,b=$('#dispatch-to')?.value||world.nodes.find(n=>n.id!==a)?.id;const v=dispatch(world,a,b,$('#dispatch-category')?.value||'passenger',{repeat:true});ui.selectedVessel=v.id;});break;
 case'follow':ui.selectedVessel=button.dataset.id||$('#vessel-select')?.value||ui.selectedVessel;ui.camera='chase';mode('journey');break;
 case'manual-advance':advanceManual(world,ui.selectedVessel);persistentEditVersion++;updateLiveUi();break;
 case'undo':if(undoStack.length){redoStack.push(captureEdit());restoreEdit(undoStack.pop());notice('Edit undone; the associated simulation snapshot is restored.');}break;
 case'redo':if(redoStack.length){pushUndo(captureEdit());restoreEdit(redoStack.pop());notice('Edit restored.');}break;
 case'save':await saveCurrent();break;
 case'slots':await refreshSlots();openDialog('slots');break;
 case'load-slot':{const p=await loadSlot(button.dataset.id);if(p){importSession(p,{undoable:true});closeDialog();mode('all');notice('Saved configuration restored.');}break;}
 case'delete-slot':if(confirm('Delete this local saved configuration? Export it first if you want to keep a copy.')){await deleteSlot(button.dataset.id);await refreshSlots();openDialog('slots');}break;
 case'compare-slot':{const p=await loadSlot(button.dataset.id);if(p){comparison=p.world;renderer?.setComparison(comparison);ui.comparison=compareWorlds(world,comparison);closeDialog();mode('network');notice('Comparing transportation configurations. The celestial atlas stays fixed.');}break;}
 case'clear-comparison':comparison=null;renderer?.setComparison(null);ui.comparison=null;renderInstruments();break;
 case'export':exportSession();break;
 case'import':$('#import-file').click();break;
 case'weave-generate':generateWeave();break;
 case'weave-pause':art.paused=!art.paused;renderInstruments();break;
 case'weave-archive':archiveArt();break;
 case'weave-export':exportTextile();break;
 case'weave-journey':{const v=world.vessels.find(v=>v.id===ui.selectedVessel);const journeys=world.arrivals.filter(a=>a.vesselId===v?.id);if(!journeys.length){notice('This vessel has not completed a journey yet. A traffic motif will exist after arrival.');break;}const candidate=admitArtwork(createTextile(world,{...art.config,mode:'traffic',journeyIds:journeys.map(a=>a.id),title:`Journey ${journeys.at(-1).id}`}));remember();art=candidate;art.paused=false;ui.selectedMotif={journeyId:journeys.at(-1).id,vesselId:v.id};renderer&&(renderer.lastTextile='');mode('loom');break;}
 case'return-journey':returnToJourney();break;
 case'exhibit-select':{const i=Number(button.dataset.index);if(inspectCollection(i)){mode('loom');notice('Artwork loaded for inspection and further editing. Its source snapshot is retained.');}break;}
 case'exhibit-restore':{const restored=admitWorld(art.source.worldSnapshot);remember();world=restored;comparison=null;lastArrivalCount=world.totalArrivals||0;resetClock();presentation=null;$('#presentation-banner').hidden=true;fixSelection();renderer&&(renderer.lastGraph='');renderer?.setComparison(null);mode('all');notice('The textile’s source configuration is active. Undo restores the previous configuration.');break;}
 case'collection-remove':{const index=Number(button.dataset.index);if(confirm('Remove this textile from the local exhibition? Saved configuration exports are unaffected.')){if(index>=0&&index<collection.length){remember();collection.splice(index,1);renderer&&(renderer.lastCollection='');renderInstruments();}}break;}
 case'archive-select':ui.archiveAttemptStart=null;ui.archiveIndex=Number(button.dataset.index)||0;ui.archiveEnvironment=CANON_EXHIBITS[ui.archiveIndex].environment;archiveAttemptResult='';renderer?.resetCamera();renderInstruments();break;
 case'historical-attempt':ui.archiveAttemptStart=world.time;archiveAttemptResult='Target acquisition ends without an operational magnetic lock. Biological interference remains. Conventional starship access is a separate possibility. No route or arrival has been added.';renderInstruments();notice('Historical connection unavailable. This exhibit does not change the experimental graph.');break;
 case'presentation':startPresentation();break;
 case'cancel-presentation':cancelPresentation();break;
 case'unwoven':ui.unwoven=!ui.unwoven;renderInstruments();break;
 case'inspect-cell':selectCell(Number($('#motif-column')?.value||0),Number($('#motif-row')?.value||0));break;
 default:break;
 }}catch(error){notice(error.message||'This operation could not be completed.',9000);}}

document.addEventListener('click',e=>{const button=e.target.closest('[data-action]');if(button)action(button.dataset.action,button);});
document.addEventListener('change',e=>{const el=e.target;switch(el.id){case'speed':ui.speed=Number(el.value);resetClock();break;case'vessel-select':ui.selectedVessel=el.value;renderInstruments();break;case'camera-select':ui.camera=el.value;renderer?.setJourneyCamera(ui.camera);renderer?.resetCamera();break;case'manual-transit':{const v=world.vessels.find(v=>v.id===ui.selectedVessel);if(v){v.manual=el.checked;persistentEditVersion++;}break;}case'art-edit':ui.artEdit=el.checked;break;case'quality':ui.quality=el.value;renderer?.setQuality(ui.quality);break;case'reduced-motion':ui.reducedMotion=el.checked;renderer?.resetCamera(true);break;case'intensity':ui.intensity=Number(el.value);document.body.classList.toggle('low-stimulation',ui.intensity<.5);break;case'music-volume':case'ambience-volume':case'effects-volume':ui.volumes[el.id.replace('-volume','')]=Number(el.value);sound.setVolumes(ui.volumes);break;case'free-camera':ui.freeCamera=el.checked;break;}if(el.id==='live-weave')ui.liveWeave=el.checked;if(el.id==='comparison-overlay')ui.comparisonOverlay=el.checked;if(el.id?.startsWith('layer-'))ui.layers[el.id.slice(6)]=el.checked;hasInteracted=true;});
document.addEventListener('input',e=>{if(e.target.id==='world-search'){ui.search=e.target.value;filterWorldSearch();}if(e.target.id==='intensity'){ui.intensity=Number(e.target.value);}if(e.target.id?.endsWith('-volume')){ui.volumes[e.target.id.replace('-volume','')]=Number(e.target.value);sound.setVolumes(ui.volumes);}});
$('#import-file').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>50*1024*1024)throw new Error('This configuration exceeds the 50 MB import limit.');const text=await file.text();importSession(text,{undoable:true});closeDialog();mode('all');notice('Configuration imported and validated.');}catch(err){notice(`Import rejected. Current session preserved. ${err.message}`,9000);}finally{e.target.value='';}});
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented)return;
 if($('#dialog').open)return;
 if(e.key==='Escape'){document.body.classList.remove('view-only');if(presentation)cancelPresentation();return;}
 const editable=/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.target.isContentEditable;
 if(editable)return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();action(e.shiftKey?'redo':'undo',{});return;}
 if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
 const nativeControl=e.target.closest('button,a,summary,[role="button"]');
 if(e.code==='Space'&&!nativeControl){e.preventDefault();action('pause',{});}
 else if(e.key.toLowerCase()==='r')renderer?.resetCamera();
 else if(e.key.toLowerCase()==='h')document.body.classList.toggle('view-only');
 else if(/^[1-7]$/.test(e.key))mode(['observatory','all','foundry','network','journey','archive','loom'][Number(e.key)-1]);
});
window.addEventListener('resize',()=>renderer?.resize());
document.addEventListener('visibilitychange',()=>{previousTime=performance.now();accumulator=0;if(document.hidden||graphicsSuspended)sound.suspend();else sound.resume();});
function updateLiveUi(){
 const m=metrics(world);for(const el of bindings.stats){const key=el.dataset.stat;textIfChanged(el,(m[key]??world[key]??0).toLocaleString());}
 textIfChanged(live.clock,`${String(Math.floor(world.time/60)).padStart(2,'0')}:${String(Math.floor(world.time%60)).padStart(2,'0')}`);textIfChanged(live.pause,ui.paused?'▶':'Ⅱ');attrIfChanged(live.pause,'aria-label',ui.paused?'Resume simulation':'Pause simulation');
 textIfChanged(live.status,`${world.nodes.length} anchors · ${m.operational} operational corridors · ${m.inTransit||0} in transit · ${m.completed} arrivals${ui.paused?' · PAUSED':''}${ui.mode==='archive'?' · READ-ONLY HISTORICAL EXHIBIT':''}`);
 const v=world.vessels.find(v=>v.id===ui.selectedVessel),hideCaption=ui.mode!=='journey'||!v;if(live.caption.hidden!==hideCaption)live.caption.hidden=hideCaption;
 if(v&&ui.mode==='journey'){
  const dest=world.nodes.find(n=>n.id===(v.nextNode||v.destination)),phase=v.phase.replaceAll('-',' '),index=PHASES.indexOf(v.phase);
  textIfChanged(live.identity,`${v.id} / ${v.category}`);textIfChanged(live.phase,phase.toUpperCase());textIfChanged(live.description,phaseText[v.phase]||'');textIfChanged(live.destination,`Destination: ${dest?.name||'Pending'} · ${Math.round((v.phaseProgress||0)*100)}%`);
  for(const el of bindings.fields){const key=el.dataset.vesselField;const value=['origin','destination','currentNode','nextNode'].includes(key)?world.nodes.find(n=>n.id===v[key])?.name||'—':key==='waitReason'?v.waitReason||`${v.category} · ${v.condition}`:v[key]??'—';textIfChanged(el,value);}
  for(const rail of [live.captionRail,...bindings.rails]){attrIfChanged(rail,'aria-label',`Transit phase: ${phase}`);[...rail.children].forEach((el,i)=>{const name=PHASES[i]===v.phase?'active':i<index?'done':'';if(el.className!==name){el.className=name;uiWork.domWrites++;}});}
  for(const el of bindings.arrivals)textIfChanged(el,v.history?.length||0);
 }
 const edge=world.edges.find(e=>e.id===ui.selectedEdge);for(const el of bindings.edge)textIfChanged(el,edge?`${edge.status} · ${Math.round(edge.progress*100)}% · ${edge.occupancy||0}/${edge.capacity} occupied`:'No corridor selected');
 if(art){
  const pct=Math.floor(100*art.manufactured/art.total);for(const el of bindings.progress)textIfChanged(el,`${pct}% · ${art.manufactured.toLocaleString()} / ${art.total.toLocaleString()} crossings`);
  for(const el of bindings.bars)if(el.style.width!==pct+'%'){el.style.width=pct+'%';uiWork.domWrites++;}
  for(const el of bindings.tracks){attrIfChanged(el,'aria-valuenow',art.manufactured);attrIfChanged(el,'aria-valuemax',art.total);}
  if(bindings.archive&&bindings.archive.disabled!==(art.manufactured<art.total))bindings.archive.disabled=art.manufactured<art.total;
  const selected=ui.selectedMotif,col=selected?.col??selected?.column,row=selected?.row;if(Number.isInteger(col)&&Number.isInteger(row)){const current=motifAt(art,col,row);if(current&&selected.woven!==current.woven){ui.selectedMotif={...current,col,row};patchCrossing(false);}}
 }
}
function stepSimulation(){stepWorld(world,STEP);if(ui.liveWeave&&art?.config.mode==='traffic'&&!art.source.liveFull&&world.totalArrivals>lastArrivalCount)appendTrafficJourneys(art,world);if(art)manufacture(art,STEP);if(world.totalArrivals>lastArrivalCount){if(world.demo==='first'&&lastArrivalCount===0){const a=world.arrivals[0];notice(`The first arrival is real. ${world.nodes.find(n=>n.id===a.destination)?.name} has received ${a.category} traffic.`,9000);}lastArrivalCount=world.totalArrivals;}tickPresentation(STEP);}
function persistenceStamp(){return `${objectId(world)}|${world.tick}|${world.revision}|${persistentEditVersion}|${objectId(art)}:${artVersion(art)}|${collection.map(a=>`${objectId(a)}:${artVersion(a)}`).join(';')}|${JSON.stringify(preferences())}`;}
async function checkpoint(){
 if(storageBusy||!hasInteracted)return;
 const stamp=persistenceStamp();if(stamp===lastSavedStamp){uiWork.autosaveSkips++;return;}
 storageBusy=true;try{await autosave(packet());lastSavedStamp=stamp;uiWork.autosaveWrites++;}catch(e){notice(`Autosave could not be written. Export your configuration to keep it. ${e.message}`,9000);}finally{storageBusy=false;}
}
function frame(now){const frameIntervalMs=Math.max(0,now-previousTime),dt=Math.min(.25,frameIntervalMs/1000);previousTime=now;if(!document.hidden){if(!ui.paused&&!graphicsSuspended){accumulator+=dt*ui.speed;let steps=0;while(accumulator>=STEP&&steps<32){stepSimulation();accumulator-=STEP;steps++;}if(steps===32)accumulator=0;}try{if(!graphicsSuspended)renderer?.update(world,art,collection,ui,dt,frameIntervalMs);}catch(e){if(!renderError){renderError=e;console.error(e);notice(`The renderer stopped: ${e.message}`,12000);}renderer?.dispose();renderer=null;$('#graphics-fallback').hidden=false;document.body.classList.add('fallback');}sound.update(world,ui.mode,world.vessels.find(v=>v.id===ui.selectedVessel),art);if(now-lastUi>220){updateLiveUi();if(['loom','threads','exhibition'].includes(ui.mode))renderWeavePreview();lastUi=now;}saveElapsed+=dt;if(saveElapsed>20){saveElapsed=0;checkpoint();}}if(toastUntil&&now>toastUntil){$('#toast').hidden=true;toastUntil=0;}requestAnimationFrame(frame);}

try{renderer=new UniverseRenderer($('#universe'),{selectNode:id=>{ui.selectedNode=id;renderInstruments();},selectVessel:id=>{if(id){ui.selectedVessel=id;mode('journey');}},selectEdge:id=>{ui.selectedEdge=id;renderInstruments();},placeNode:p=>{if(ui.placing)change(()=>{const n=addNode(world,{position:p,environment:'station'});ui.selectedNode=n.id;ui.placing=false;renderer.placementMode=false;});},selectMotif,selectCell,contextLost:()=>{if(graphicsSuspended)return;graphicsSuspended=true;pauseBeforeGraphicsLoss=ui.paused;ui.paused=true;resetClock();sound.suspend();notice('Graphics context interrupted. Your simulation is paused and can be saved.',10000);},contextRestored:()=>{graphicsSuspended=false;ui.paused=pauseBeforeGraphicsLoss;resetClock();renderer?.invalidate();if(!document.hidden)sound.resume();updateLiveUi();notice(ui.paused?'Graphics context restored. The simulation remains paused.':'Graphics context restored. The simulation has resumed.');}});renderer.setQuality(ui.quality);}catch(e){renderError=e;console.warn('Graphics unavailable:',e.message);$('#graphics-fallback').hidden=false;document.body.classList.add('fallback');}
mode('observatory',{instant:true});
requestAnimationFrame(frame);
refreshSlots().catch(()=>{});
recoverAutosave().then(p=>{if(p&&!hasInteracted){importSession(p);notice('Recovered your previous network and textile. Continue when ready.',7000);}}).catch(e=>notice(`Recovery could not be read: ${e.message}`));
window.addEventListener('pagehide',()=>{checkpoint();sound.suspend();});
window.__woven={version:'0.1.1',getState:()=>clone(state()),stats:()=>renderer?.stats()||{renderer:'unavailable',error:renderError?.message},audioStatus:()=>sound.getStatus(),storageStatus:getStorageStatus,uiStats:()=>({...uiWork,graphicsSuspended})};
if(new URLSearchParams(location.search).has('test'))Object.assign(window.__woven,{stepTicks:n=>{if(!Number.isInteger(n)||n<0||n>12000)throw new Error('Test tick count out of bounds');for(let i=0;i<n;i++)stepSimulation();updateLiveUi();renderWeavePreview();return metrics(world);},importSession,mode,checkpoint,packet});
