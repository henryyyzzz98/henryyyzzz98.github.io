const $=id=>document.getElementById(id);
let stations=[
{name:"Pasir Ris",code:"EW1",zh:"巴西立",ta:"பாசிர் ரிஸ்",interchange:false,doorSide:"left"},
{name:"Tampines",code:"EW2",zh:"淡滨尼",ta:"தம்பines",interchange:true,doorSide:"left"},
{name:"Simei",code:"EW3",zh:"四美",ta:"சிமெய்",interchange:false,doorSide:"left"},
{name:"Tanah Merah",code:"EW4",zh:"丹那美拉",ta:"தானா மேரா",interchange:true,doorSide:"left"},
{name:"Bedok",code:"EW5",zh:"勿洛",ta:"பெடோக்",interchange:false,doorSide:"left"},
{name:"Kembangan",code:"EW6",zh:"景万岸",ta:"கெம்பாங்கான்",interchange:false,doorSide:"left"},
{name:"Eunos",code:"EW7",zh:"友诺士",ta:"யூனோஸ்",interchange:false,doorSide:"left"},
{name:"Paya Lebar",code:"EW8",zh:"巴耶利峇",ta:"பாய லேபார்",interchange:true,doorSide:"left"},
{name:"Aljunied",code:"EW9",zh:"阿裕尼",ta:"அலજூனிட்",interchange:false,doorSide:"left"},
{name:"Tiong Bahru",code:"EW17",zh:"中峇鲁",ta:"தியோங் பாரு",interchange:false,doorSide:"left"},
{name:"Tuas Link",code:"EW33",zh:"大士连路",ta:"துவாஸ் லிங்க்",interchange:false,doorSide:"left"}
];
let current=0;
let sim={running:false,phase:'station',elapsed:0,last:0,direction:1,progress:0};
let simTimer=null;
const cfg=()=>({name:$('lineName').value||'Custom Line',code:$('lineCode').value||'XX',destination:$('direction').value==='reverse'?(stations[0]?.name||''):(stations.at(-1)?.name||$('destination').value||''),train:$('trainNumber').value||'',color:$('lineColor').value});
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function activeIndex(){return Math.max(0,Math.min(current,stations.length-1))}
function dir(){return sim.direction}
function nextIndex(){return Math.max(0,Math.min(stations.length-1,activeIndex()+dir()))}
function renderStations(){
 $('stationList').innerHTML=stations.map((s,i)=>`<div class="station-row ${i===activeIndex()?'current-row':''}" data-index="${i}" draggable="true">
 <span class="drag" title="Drag to reorder">⠿</span><span class="station-number">${String(i+1).padStart(2,'0')}</span>
 <input class="name-input" aria-label="Station name" value="${esc(s.name)}" data-field="name">
 <input class="code-input" aria-label="Station code" value="${esc(s.code)}" data-field="code">
 <select class="door-input" aria-label="Door side" data-field="doorSide" title="Door opening side"><option value="left" ${(s.doorSide||'left')==='left'?'selected':''}>L ◀</option><option value="right" ${s.doorSide==='right'?'selected':''}>R ▶</option></select>
 <button class="inter-toggle ${s.interchange?'on':''}" title="Toggle interchange" data-interchange="${i}">⇄</button>
 <button class="delete" title="Remove station" data-delete="${i}">×</button></div>`).join('');
 $('stationCount').textContent=`${stations.length} STATIONS`;
 $('sideProjectName').textContent=cfg().name;$('sideProjectMeta').textContent=`${$('lineCode').value||'XX'} · ${stations.length} stations`;
 $('currentStation').innerHTML=stations.map((s,i)=>`<option value="${i}" ${i===activeIndex()?'selected':''}>${esc(s.name)}</option>`).join('');
}
function displayStationIndex(){return sim.phase==='travel' ? nextIndex() : activeIndex()}
function renderSign(){
 const s=stations[displayStationIndex()]||{name:'Station name',code:cfg().code+'00',zh:'',ta:''},c=cfg();
 const code=s.code||$('lineCode').value+'00';
 ['mainStation','mainStation2'].forEach(id=>$(id).textContent=s.name);
 ['mainTranslations','mainTranslations2'].forEach(id=>$(id).textContent=[s.zh,s.ta].filter(Boolean).join('　'));
 ['mainCode','mainCode2','topCode','topCode2'].forEach(id=>$(id).textContent=code);
 ['topDestination','topDestination2'].forEach(id=>$(id).textContent=c.destination||'Destination');
 const doorSide=s.doorSide||$('doorSide').value||'left';
 const travelling=sim.phase==='travel';
 ['doorText','doorText2'].forEach(id=>$(id).textContent=travelling?'Doors closed':(doorSide==='right'?'Doors open on opposite side':'Doors open on this side'));
 ['doorTriangle','doorTriangle2'].forEach(id=>{$(id).classList.toggle('right',doorSide==='right');$(id).classList.toggle('hidden',travelling)});
 document.querySelectorAll('.line-chip').forEach(el=>{el.style.background=c.color;el.style.borderColor=c.color});
 $('largeTrainNumber').textContent=c.train;
 $('largeRouteDirection').textContent=`${stations[0]?.name||''} » ${c.destination}`.toUpperCase();
 $('largeProgress').textContent=`${activeIndex()+1} / ${stations.length}`;
 $('mapLineName').textContent=c.name.toUpperCase();$('mapLineName2').textContent=c.name.toUpperCase();
 $('mapRouteLabel').textContent=$('mapRouteLabel2').textContent=`${$('lineCode').value||'XX'} · ${stations.length} STATIONS`;
 document.documentElement.style.setProperty('--route-color',c.color);
}
function mapMarkup(){const c=cfg();return stations.map((s,i)=>`<div class="map-station ${i===activeIndex()?'current':''} ${s.interchange?'interchange':''}"><div class="station-code">${esc(s.code||$('lineCode').value)}</div><div class="node"></div>${i===activeIndex()?'<div class="current-tag">● TRAIN HERE</div>':''}<div class="station-name">${esc(s.name)}</div></div>`).join('')}
function updateTrainMarker(){
 const visualPosition=sim.phase==='travel'?(activeIndex()+dir()*sim.progress):activeIndex();
 ['trainMarker','trainMarker2'].forEach(id=>{const el=$(id);if(!el)return;el.style.left=`${Math.max(0,visualPosition)*76+41}px`;el.classList.toggle('moving',sim.phase==='travel');});
}
function centerTrainOnMap(){
 const pos=(sim.phase==='travel'?(activeIndex()+dir()*sim.progress):activeIndex())*76+41;
 ['routeMap','routeMap2'].forEach(id=>{const map=$(id),scroller=map?.parentElement;if(scroller&&scroller.clientWidth)scroller.scrollLeft=Math.max(0,pos-scroller.clientWidth/2)});
}
function renderMap(){const html=mapMarkup();$('routeMap').innerHTML=html+'<div class="train-marker" id="trainMarker"></div>';$('routeMap2').innerHTML=html+'<div class="train-marker" id="trainMarker2"></div>';updateTrainMarker();centerTrainOnMap()}
function render(){renderStations();renderSign();renderMap();updateSimUI()}
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(window.__toast);window.__toast=setTimeout(()=>t.classList.remove('show'),2200)}
function atTerminal(){return activeIndex()===(dir()===1?stations.length-1:0)}
function travelSeconds(){return Number($('travelTime').value||8)/Number($('simSpeed').value||1)}
function dwellSeconds(){return Number($('dwellTime').value||5)/Number($('simSpeed').value||1)}
function updateSimUI(){
 const terminal=atTerminal();
 $('simStart').disabled=sim.running||stations.length<2||terminal;
 $('simPause').disabled=!sim.running;
 $('simState').innerHTML=`<i class="${sim.running?'running':''}"></i> ${sim.running?(sim.phase==='travel'?'IN TRANSIT':'STOPPED AT STATION'):terminal?'AT TERMINUS':'AT STATION'}`;
 const phaseDuration=sim.phase==='travel'?travelSeconds():dwellSeconds();
 const remaining=Math.max(0,phaseDuration-sim.elapsed);
 $('simCountdown').textContent=`${remaining.toFixed(1)}s`;
 $('simProgressBar').style.width=`${Math.min(100,(sim.elapsed/phaseDuration)*100)}%`;
 $('simPhaseText').textContent=sim.phase==='travel'?`Travelling to ${stations[nextIndex()]?.name||'next station'}`:sim.running?`Station stop · ${stations[activeIndex()]?.name||''}`:terminal?'Journey complete — reverse to continue':'Ready at '+(stations[activeIndex()]?.name||'station');
 const nxt=stations[nextIndex()];$('simNextStation').innerHTML=nxt&&!terminal?`${esc(nxt.name)} <em>${esc(nxt.code)}</em>`:terminal?'Terminal station reached':'—';
 $('simDirectionText').textContent=dir()===1?`Towards ${stations.at(-1)?.name||''} →`:`← Towards ${stations[0]?.name||''}`;
 $('simReverse').innerHTML=dir()===1?'<span>⇄</span> Reverse direction':'<span>⇄</span> Forward direction';
 $('largeProgress').textContent=`${activeIndex()+1} / ${stations.length}`;
}
function pauseSimulation(){sim.running=false;if(simTimer){clearInterval(simTimer);simTimer=null}updateSimUI();}
function startSimulation(){if(stations.length<2){toast('Add at least two stations to run the train');return}if(atTerminal()){toast('At the terminal. Reverse direction to continue.');return}if(sim.running)return;sim.running=true;sim.last=performance.now();simTimer=setInterval(tick,100);updateSimUI();}
function beginTravel(){sim.phase='travel';sim.elapsed=0;sim.progress=0;renderSign();updateTrainMarker();updateSimUI()}
function arriveAtNext(){current=nextIndex();sim.phase='station';sim.elapsed=0;sim.progress=0;renderStations();renderSign();renderMap();centerTrainOnMap();if(atTerminal()){pauseSimulation();toast(`Arrived at ${stations[current].name} — terminal station`)}else updateSimUI()}
function tick(){if(!sim.running)return;const now=performance.now();const dt=Math.min(.25,(now-sim.last)/1000);sim.last=now;sim.elapsed+=dt;const duration=sim.phase==='travel'?travelSeconds():dwellSeconds();if(sim.phase==='station'&&sim.elapsed>=duration){beginTravel()}else if(sim.phase==='travel'){sim.progress=Math.min(1,sim.elapsed/duration);updateTrainMarker();renderSign();if(sim.progress>=1){arriveAtNext();if(sim.running)updateSimUI()}}updateSimUI()}
function stepStation(amount){pauseSimulation();if(!stations.length)return;current=Math.max(0,Math.min(stations.length-1,activeIndex()+amount));sim.phase='station';sim.elapsed=0;sim.progress=0;render();}
$('stationList').addEventListener('input',e=>{const row=e.target.closest('.station-row');if(!row)return;const i=+row.dataset.index;stations[i][e.target.dataset.field]=e.target.value;renderSign();renderMap();});
$('stationList').addEventListener('change',e=>{const row=e.target.closest('.station-row');if(!row)return;const i=+row.dataset.index;if(e.target.dataset.field==='doorSide'){stations[i].doorSide=e.target.value;renderSign()}});
$('stationList').addEventListener('click',e=>{const inter=e.target.dataset.interchange;if(inter!==undefined){stations[+inter].interchange=!stations[+inter].interchange;render();toast('Interchange setting updated');return}const del=e.target.dataset.delete;if(del!==undefined){stations.splice(+del,1);current=Math.min(current,Math.max(0,stations.length-1));pauseSimulation();render();toast('Station removed')}});
let draggedIndex=null;
$('stationList').addEventListener('dragstart',e=>{const row=e.target.closest('.station-row');if(!row)return;draggedIndex=+row.dataset.index;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(draggedIndex))});
$('stationList').addEventListener('dragover',e=>{if(e.target.closest('.station-row'))e.preventDefault()});
$('stationList').addEventListener('drop',e=>{const row=e.target.closest('.station-row');if(!row||draggedIndex===null)return;e.preventDefault();const target=+row.dataset.index;const moved=stations.splice(draggedIndex,1)[0];stations.splice(target,0,moved);if(current===draggedIndex)current=target;else if(draggedIndex<current&&target>=current)current--;else if(draggedIndex>current&&target<=current)current++;draggedIndex=null;pauseSimulation();render();toast('Station order updated')});
$('stationList').addEventListener('dragend',()=>draggedIndex=null);
$('addStation').onclick=()=>{const name=$('newStation').value.trim();if(!name){toast('Enter a station name first');return}stations.push({name,code:$('newCode').value.trim()||($('lineCode').value||'XX')+String(stations.length+1),zh:'',ta:'',interchange:false,doorSide:'left'});$('newStation').value='';$('newCode').value=($('lineCode').value||'XX')+String(stations.length+1);current=stations.length-1;pauseSimulation();render();toast('Station added to route')};
$('newStation').addEventListener('keydown',e=>{if(e.key==='Enter')$('addStation').click()});
['lineName','lineCode','destination','trainNumber','lineColor','labelStyle'].forEach(id=>$(id).addEventListener('input',()=>{if(id==='lineColor')$('colorHex').textContent=$('lineColor').value.toUpperCase();renderSign();renderMap();$('sideProjectName').textContent=cfg().name;$('sideProjectMeta').textContent=`${$('lineCode').value||'XX'} · ${stations.length} stations`}));
$('currentStation').addEventListener('change',()=>{pauseSimulation();current=+$('currentStation').value;sim.phase='station';sim.elapsed=0;sim.progress=0;render()});
$('doorSide').addEventListener('change',()=>{renderSign()});
$('direction').addEventListener('change',()=>{sim.direction=$('direction').value==='reverse'?-1:1;pauseSimulation();sim.phase='station';sim.elapsed=0;render()});
$('simStart').onclick=startSimulation;$('simPause').onclick=pauseSimulation;
$('simNext').onclick=()=>stepStation(dir());$('simPrevious').onclick=()=>stepStation(-dir());
$('simReverse').onclick=()=>{pauseSimulation();sim.direction*=-1;$('direction').value=dir()===1?'forward':'reverse';sim.phase='station';sim.elapsed=0;sim.progress=0;render();toast(dir()===1?'Train direction set towards destination':'Train direction reversed')};
['travelTime','dwellTime','simSpeed'].forEach(id=>$(id).addEventListener('change',updateSimUI));
function exportProject(){const data={version:2,config:{...cfg(),destination:$('destination').value},currentStation:activeIndex(),doorSide:$('doorSide').value,direction:dir()===1?'forward':'reverse',stations};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='mrtdisplay-route.json';a.click();URL.revokeObjectURL(a.href);toast('Project exported as JSON')}
$('exportBtn').onclick=exportProject;$('importBtn').onclick=()=>$('importFile').click();
$('importFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());pauseSimulation();stations=Array.isArray(d.stations)?d.stations.map(s=>({...s,doorSide:s.doorSide||'left'})):stations;const c=d.config||{};if(c.name)$('lineName').value=c.name;if(c.code)$('lineCode').value=c.code;if(c.destination)$('destination').value=c.destination;if(c.train)$('trainNumber').value=c.train;if(c.color)$('lineColor').value=c.color;current=Math.min(d.currentStation||0,Math.max(0,stations.length-1));sim.direction=d.direction==='reverse'?-1:1;$('direction').value=d.direction||'forward';$('doorSide').value=d.doorSide||'left';sim.phase='station';sim.elapsed=0;render();toast('Project imported')}catch(err){toast('Could not read that project file')}e.target.value=''};
function showView(v){document.querySelectorAll('.view').forEach(el=>el.classList.remove('active-view'));$(v==='builder'?'builderView':'previewView').classList.add('active-view');document.querySelectorAll('.nav').forEach(el=>el.classList.toggle('active',el.dataset.view===v));$('pageTitle').textContent=v==='builder'?'Route builder':'Signage preview';window.scrollTo(0,0)}
document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>showView(b.dataset.view));$('backToBuilder').onclick=()=>showView('builder');
$('focusMap').onclick=()=>{$('mapCard').scrollIntoView({behavior:'smooth',block:'center'});$('mapCard').style.outline='2px solid #16a66b';setTimeout(()=>$('mapCard').style.outline='',1200)};
render();
