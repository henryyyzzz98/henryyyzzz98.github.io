const $=id=>document.getElementById(id);
let stations=[
{name:"Pasir Ris",code:"EW1",zh:"巴西立",ta:"பாசிர் ரிஸ்",interchange:false},
{name:"Tampines",code:"EW2",zh:"淡滨尼",ta:"தம்பines",interchange:true},
{name:"Simei",code:"EW3",zh:"四美",ta:"சிமெய்",interchange:false},
{name:"Tanah Merah",code:"EW4",zh:"丹那美拉",ta:"தானா மேரா",interchange:true},
{name:"Bedok",code:"EW5",zh:"勿洛",ta:"பெடோக்",interchange:false},
{name:"Kembangan",code:"EW6",zh:"景万岸",ta:"கெம்பாங்கான்",interchange:false},
{name:"Eunos",code:"EW7",zh:"友诺士",ta:"யூனோஸ்",interchange:false},
{name:"Paya Lebar",code:"EW8",zh:"巴耶利峇",ta:"பாய லேபார்",interchange:true},
{name:"Aljunied",code:"EW9",zh:"阿裕尼",ta:"அல்ஜூனிட்",interchange:false},
{name:"Tiong Bahru",code:"EW17",zh:"中峇鲁",ta:"தியோங் பாரு",interchange:false},
{name:"Tuas Link",code:"EW33",zh:"大士连路",ta:"துவாஸ் லிங்க்",interchange:false}
];
let current=stations.length-1;
const cfg=()=>({name:$('lineName').value||'Custom Line',code:$('lineCode').value||'XX',destination:$('destination').value||stations.at(-1)?.name||'',train:$('trainNumber').value||'',color:$('lineColor').value});
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function activeIndex(){return Math.max(0,Math.min(current,stations.length-1))}
function renderStations(){
 $('stationList').innerHTML=stations.map((s,i)=>`<div class="station-row ${i===activeIndex()?'current-row':''}" data-index="${i}" draggable="true">
 <span class="drag" title="Move station">⠿</span><span class="station-number">${String(i+1).padStart(2,'0')}</span>
 <input class="name-input" aria-label="Station name" value="${esc(s.name)}" data-field="name">
 <input class="code-input" aria-label="Station code" value="${esc(s.code)}" data-field="code">
 <button class="inter-toggle ${s.interchange?'on':''}" title="Toggle interchange" data-interchange="${i}">⇄</button>
 <button class="delete" title="Remove station" data-delete="${i}">×</button></div>`).join('');
 $('stationCount').textContent=`${stations.length} STATIONS`;
 $('sideProjectName').textContent=cfg().name;$('sideProjectMeta').textContent=`${cfg().code} · ${stations.length} stations`;
 $('currentStation').innerHTML=stations.map((s,i)=>`<option value="${i}" ${i===activeIndex()?'selected':''}>${esc(s.name)}</option>`).join('');
}
function renderSign(){
 const s=stations[activeIndex()]||{name:'Station name',code:cfg().code+'00',zh:'',ta:''},c=cfg();
 const dest=$('direction').value==='forward'?c.destination:(stations[0]?.name||c.destination);
 const code=s.code||c.code+'00';
 ['mainStation','mainStation2'].forEach(id=>$(id).textContent=s.name);
 ['mainTranslations','mainTranslations2'].forEach(id=>$(id).textContent=[s.zh,s.ta].filter(Boolean).join('　'));
 ['mainCode','mainCode2','topCode','topCode2'].forEach(id=>$(id).textContent=code);
 ['topDestination','topDestination2'].forEach(id=>$(id).textContent=dest);
 const right=$('doorSide').value==='right';
 ['doorText','doorText2'].forEach(id=>$(id).textContent=right?'Doors open on opposite side':'Doors open on this side');
 ['doorTriangle','doorTriangle2'].forEach(id=>$(id).classList.toggle('right',right));
 document.querySelectorAll('.line-chip').forEach(el=>el.style.background=c.color);
 document.querySelectorAll('.line-chip').forEach(el=>el.style.borderColor=lighten(c.color));
 $('largeTrainNumber').textContent=c.train;
 $('largeRouteDirection').textContent=`${stations[0]?.name||''} » ${dest}`.toUpperCase();
 $('largeProgress').textContent=`${activeIndex()+1} / ${stations.length}`;
 $('mapLineName').textContent=c.name.toUpperCase();$('mapLineName2').textContent=c.name.toUpperCase();
 $('mapRouteLabel').textContent=$('mapRouteLabel2').textContent=`${c.code} · ${stations.length} STATIONS`;
 document.documentElement.style.setProperty('--route-color',c.color);
}
function lighten(hex){return hex}
function mapMarkup(){
 const c=cfg();
 return stations.map((s,i)=>`<div class="map-station ${i===activeIndex()?'current':''} ${s.interchange?'interchange':''}">
 <div class="station-code">${esc(s.code||c.code)} </div><div class="node"></div>
 ${i===activeIndex()?'<div class="current-tag">● TRAIN HERE</div>':''}
 <div class="station-name">${esc(s.name)}</div></div>`).join('');
}
function renderMap(){const html=mapMarkup();$('routeMap').innerHTML=html;$('routeMap2').innerHTML=html;}
function render(){renderStations();renderSign();renderMap();}
$('stationList').addEventListener('input',e=>{const row=e.target.closest('.station-row');if(!row)return;const i=+row.dataset.index;stations[i][e.target.dataset.field]=e.target.value;renderSign();renderMap();});
$('stationList').addEventListener('click',e=>{
 const inter=e.target.dataset.interchange;
 if(inter!==undefined){stations[+inter].interchange=!stations[+inter].interchange;render();toast('Interchange setting updated');return}
 const del=e.target.dataset.delete;
 if(del!==undefined){stations.splice(+del,1);current=Math.min(current,stations.length-1);render();toast('Station removed')}
});
let draggedIndex=null;
$('stationList').addEventListener('dragstart',e=>{const row=e.target.closest('.station-row');if(!row)return;draggedIndex=+row.dataset.index;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(draggedIndex));});
$('stationList').addEventListener('dragover',e=>{if(e.target.closest('.station-row'))e.preventDefault()});
$('stationList').addEventListener('drop',e=>{const row=e.target.closest('.station-row');if(!row||draggedIndex===null)return;e.preventDefault();const target=+row.dataset.index;const moved=stations.splice(draggedIndex,1)[0];stations.splice(target,0,moved);if(current===draggedIndex)current=target;else if(draggedIndex<current&&target>=current)current--;else if(draggedIndex>current&&target<=current)current++;draggedIndex=null;render();toast('Station order updated')});
$('stationList').addEventListener('dragend',()=>draggedIndex=null);
$('addStation').onclick=()=>{const name=$('newStation').value.trim();if(!name){toast('Enter a station name first');return}stations.push({name,code:$('newCode').value.trim()||cfg().code+String(stations.length+1),zh:'',ta:'',interchange:false});$('newStation').value='';$('newCode').value=cfg().code+String(stations.length+1);current=stations.length-1;render();toast('Station added to route')};
$('newStation').addEventListener('keydown',e=>{if(e.key==='Enter')$('addStation').click()});
['lineName','lineCode','destination','trainNumber','lineColor','labelStyle'].forEach(id=>$(id).addEventListener('input',()=>{if(id==='lineColor')$('colorHex').textContent=$('lineColor').value.toUpperCase();renderSign();renderMap();$('sideProjectName').textContent=cfg().name;$('sideProjectMeta').textContent=`${cfg().code} · ${stations.length} stations`}));
['currentStation','doorSide','direction'].forEach(id=>$(id).addEventListener('change',()=>{if(id==='currentStation')current=+$('currentStation').value;render()}));
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(window.__toast);window.__toast=setTimeout(()=>t.classList.remove('show'),2200)}
function exportProject(){const data={version:1,config:cfg(),currentStation:activeIndex(),doorSide:$('doorSide').value,direction:$('direction').value,stations};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='transit-studio-route.json';a.click();URL.revokeObjectURL(a.href);toast('Project exported as JSON')}
$('exportBtn').onclick=exportProject;
$('importBtn').onclick=()=>$('importFile').click();
$('importFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());stations=Array.isArray(d.stations)?d.stations:stations;const c=d.config||{};if(c.name)$('lineName').value=c.name;if(c.code)$('lineCode').value=c.code;if(c.destination)$('destination').value=c.destination;if(c.train)$('trainNumber').value=c.train;if(c.color)$('lineColor').value=c.color;current=Math.min(d.currentStation||0,stations.length-1);$('doorSide').value=d.doorSide||'left';$('direction').value=d.direction||'forward';render();toast('Project imported')}catch(err){toast('Could not read that project file')}e.target.value=''};
function showView(v){document.querySelectorAll('.view').forEach(el=>el.classList.remove('active-view'));$(v==='builder'?'builderView':'previewView').classList.add('active-view');document.querySelectorAll('.nav').forEach(el=>el.classList.toggle('active',el.dataset.view===v));$('pageTitle').textContent=v==='builder'?'Route builder':'Signage preview';window.scrollTo(0,0)}
document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>showView(b.dataset.view));$('backToBuilder').onclick=()=>showView('builder');
$('focusMap').onclick=()=>{$('mapCard').scrollIntoView({behavior:'smooth',block:'center'});$('mapCard').style.outline='2px solid #16a66b';setTimeout(()=>$('mapCard').style.outline='',1200)};
render();