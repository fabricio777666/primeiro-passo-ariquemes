import {icon} from './icons.js?v=3';
import {money} from './model.js?v=3';

const node = document.getElementById('map'), caption=document.getElementById('mapNote');
let map, layer, onOpen;
const byId=new Map();
const fallback='O mapa não carregou. Use “Ver no mapa” na ficha de cada local.';
export function showMap(rows,open) {
  onOpen=open;
  const L=window.L;
  if(!L){node.innerText=fallback;return}
  if(!map){
    map=L.map(node,{scrollWheelZoom:false,zoomControl:false,attributionControl:true,preferCanvas:true,
      zoomAnimation:!matchMedia('(prefers-reduced-motion: reduce)').matches}).setView([-9.911,-63.031],13);
    L.control.zoom({position:'topright',zoomInTitle:'Aproximar',zoomOutTitle:'Afastar'}).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,
      attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    }).on('tileerror',()=>{caption.innerText=fallback}).addTo(map);
    layer=L.layerGroup().addTo(map);
    map.on('zoomend',markers);
    new ResizeObserver(()=>map.invalidateSize()).observe(node);
  }
  map.invalidateSize();
  map.closePopup();
  byId.clear();
  for(const row of rows) if(row.pos)byId.set(row.id,row);
  const isHome=rows[0]?.type==='moradia';
  caption.innerText=(isHome?'Bairros aproximados (IBGE, 2022). Cada grupo mostra o menor aluguel anunciado.':'Pontos aproximados. Toque para ver as empresas.')+
    (rows.length>byId.size?' Alguns resultados só aparecem na lista por falta de coordenadas.':'');
  if(byId.size)map.fitBounds([...byId.values()].map(r=>r.pos),{padding:[50,43],maxZoom:15,animate:false});
  markers();
}
function markers(){
  layer.clearLayers();
  const pins=[];
  for(const row of byId.values()){
    const point=map.project(row.pos),home=row.type==='moradia';
    const found=pins.find(g=>Math.abs(g.point.x-point.x)<(home?83:51)&&Math.abs(g.point.y-point.y)<35);
    if(found)found.rows.push(row);else pins.push({point,rows:[row]});
  }
  for(const g of pins){
    const first=g.rows[0],home=first.type==='moradia';
    if(home)g.rows.sort((a,b)=>a.price-b.price);
    const symbol=home?money(g.rows[0].price):icon('store')+(g.rows.length>1?g.rows.length:'');
    const label=home?'Ver aluguéis perto de '+first.zone:'Ver '+first.name;
    const pin=window.L.marker(first.pos,{title:label,alt:label,icon:window.L.divIcon({
      className:'marker',html:'<span class="'+(home?'':'biz')+'">'+symbol+'</span>',iconSize:[home?80:42,32]
    })}).addTo(layer);
    pin.getElement().setAttribute('aria-label',label);
    pin.getElement().dataset.ids=g.rows.map(x=>x.id).join(' ');
    const panel=document.createElement('div');
    const top=document.createElement('strong');
    top.textContent=home?'Aluguéis na região':'Empresas na região';
    panel.append(top);
    for(const x of g.rows){
      const button=document.createElement('button');
      button.className='mapItem';
      button.textContent=home?x.zone+' • '+x.kind+' • '+money(x.price):x.name;
      button.onclick=()=>onOpen(x.id);
      panel.append(button);
    }
    pin.bindPopup(panel);
  }
}
export function focusMarker(id,on){
  for(const el of node.querySelectorAll('[data-ids]'))if(el.dataset.ids.split(' ').includes(id)){
    el.classList.toggle('focus',on);
    el.style.zIndex=on?'3000':'';
  }
}
