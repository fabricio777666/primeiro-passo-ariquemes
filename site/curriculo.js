import {combineJobs} from './model.js?v=3';

const $ = id => document.getElementById(id);
const val = id => $(id).value.trim().normalize('NFC').replace(/\t/g,' ');
const width=595.28, height=841.89, margin=44, lineWidth=width-2*margin;
// A prévia e o PDF usam a mesma composição, em pontos de uma folha A4.
const ink='#182443', text='#27344b', accent='#344399', muted='#56627a';
const fontNames=['Helvetica','Helvetica-Bold'];
const measure=document.createElement('canvas').getContext('2d');
let fonts, pages, frame, nativePrint=false, roleEdited=false;

function fits(line,size,bold){
  let length;
  if(fonts){
    try{length=fonts[Number(bold)].widthOfTextAtSize(line,size)}
    catch{nativePrint=true}
  }
  if(length===undefined){
    measure.font=(bold?'bold ':'')+size+'px Arial';
    length=measure.measureText(line).width;
  }
  return length<=lineWidth-6;
}

function wrap(value,size,bold){
  const rows=[];
  for(const paragraph of value.split(/\n+/).map(s=>s.trim()).filter(Boolean)){
    let row='';
    for(let word of paragraph.split(/\s+/)){
      const next=row?row+' '+word:word;
      if(fits(next,size,bold)){row=next;continue}
      if(row)rows.push(row);
      row='';
      if(fits(word,size,bold)){row=word;continue}
      for(const letter of word){
        if(!fits(row+letter,size,bold)){rows.push(row);row=''}
        row+=letter;
      }
    }
    if(row)rows.push(row);
  }
  return rows;
}

function compose(scale){
  const sheets=[];
  let lines,y;
  function newPage(){
    lines=[{y:margin-4,rule:3,color:accent}];
    sheets.push(lines);
    y=margin+7;
  }
  function block(value,size,bold,color,space=0,after=0){
    const rows=wrap(value,size,bold);
    if(!rows.length)return;
    y+=space*scale;
    for(const row of rows){
      if(y+size*1.4+after>height-margin)newPage();
      lines.push({y:y+size,value:row,size,bold,color});
      y+=size*1.4;
    }
  }
  newPage();
  const name=val('fullName');
  block(name||'Seu nome',24*scale,true,name?ink:'#8391ad',4);
  block(val('role'),13*scale,true,accent,2);
  block(['location','phone','email'].map(val).filter(Boolean).join('   •   '),10.7*scale,false,muted,7);
  const section=(title,field)=>{
    const value=val(field);
    if(!value)return;
    if(y+70*scale>height-margin)newPage();
    y+=17*scale;
    lines.push({y,rule:.8,color:'#d9dfed'});
    block(title.toUpperCase(),10.8*scale,true,accent,10,17*scale);
    block(value,11.8*scale,false,text,5);
  };
  section('Objetivo profissional','goal');
  section('Formação','school');
  section('Experiência e projetos','experience');
  section('Cursos e oficinas','courses');
  section('Habilidades e idiomas','skills');
  section('Perfil profissional','profile');
  return sheets;
}

function svg(tag,attrs){
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  return node;
}

function preview(){
  cancelAnimationFrame(frame);
  nativePrint=!fonts;
  pages=compose(1);
  if(pages.length>1)pages=compose(.93);
  if(pages.length>1)pages=compose(.88);
  if(pages.length>1)pages=compose(1);
  const container=document.createDocumentFragment();
  pages.forEach((lines,i)=>{
    const page=svg('svg',{viewBox:'0 0 '+width+' '+height,'aria-label':'Página '+(i+1),'font-family':'Arial, sans-serif'});
    for(const {y,rule,value,size,bold,color} of lines){
      if(rule){
        page.append(svg('rect',{x:margin,y,width:lineWidth,height:rule,fill:color}));
      }else{
        const item=svg('text',{x:margin,y,fill:color,'font-size':size,'font-weight':bold?700:400});
        item.textContent=value;
        page.append(item);
      }
    }
    container.append(page);
  });
  $('pages').replaceChildren(container);
  $('count').textContent=pages.length===1?'1 página A4':pages.length+' páginas A4';
  $('status').textContent=nativePrint?'Use “Salvar como PDF” na janela de impressão para preservar todos os caracteres.':'';
}

const scrollToPart = id => $(id).scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
$('fields').addEventListener('submit',e=>e.preventDefault());
$('fields').addEventListener('input',e=>{
  if(e.target.id==='role')roleEdited=true;
  for(const field of $('fields').querySelectorAll('input,textarea'))field.setCustomValidity('');
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(preview);
});
$('clear').addEventListener('click',()=>{
  if(!confirm('Limpar todos os campos? Você perderá o texto desta página.'))return;
  $('fields').reset();
  $('origin').hidden=true;
  roleEdited=true;
  $('fields').dispatchEvent(new Event('input'));
  $('fullName').focus();
});
$('jump').onclick=()=>scrollToPart('preview');
$('back').onclick=()=>scrollToPart('editor');

function valid(){
  if(!val('fullName'))$('fullName').setCustomValidity('Informe o seu nome.');
  if(!val('email')&&!val('phone'))$('phone').setCustomValidity('Preencha o telefone ou o e-mail.');
  if(val('phone') && !/^[\d() .+\-]+$/.test(val('phone'))) $('phone').setCustomValidity('Confira o telefone e inclua o DDD.');
  if(val('phone') && !/^(55)?\d{10,11}$/.test(val('phone').replace(/\D/g,'')))$('phone').setCustomValidity('Confira o telefone e inclua o DDD.');
  if(!['school','experience','courses','skills'].some(id=>val(id)))$('school').setCustomValidity('Inclua sua formação, uma experiência, um curso ou uma habilidade.');
  return $('fields').reportValidity();
}

const colorOf = hex => window.PDFLib.rgb(...hex.slice(1).match(/../g).map(c=>parseInt(c,16)/255));
async function createPDF(){
  const pdf=await window.PDFLib.PDFDocument.create();
  pdf.setTitle('Currículo - '+val('fullName'));
  const family=await Promise.all(fontNames.map(name=>pdf.embedFont(name)));
  for(const lines of pages){
    const page=pdf.addPage([width,height]);
    for(const {y,rule,value,size,bold,color} of lines){
      const base={x:margin,y:height-y,color:colorOf(color)};
      if(rule)page.drawRectangle({...base,y:height-y-rule,width:lineWidth,height:rule});
      else page.drawText(value,{...base,size,font:family[Number(bold)]});
    }
  }
  const href=URL.createObjectURL(new Blob([await pdf.save()],{type:'application/pdf'}));
  const a=document.createElement('a');
  a.download='Currículo - '+val('fullName').replace(/[^\p{L}\p{N} -]/gu,'').trim()+'.pdf';
  a.href=href;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(href),60000);
}

$('download').addEventListener('click',async()=>{
  if(!valid())return;
  preview();
  if(nativePrint){window.print();return}
  $('download').disabled=true;
  try{
    await createPDF();
    $('status').textContent='PDF gerado. Confira o arquivo antes de enviá-lo.';
  }catch{
    $('status').textContent='Use a opção “Salvar como PDF” da janela de impressão.';
    window.print();
  }finally{$('download').disabled=false}
});

async function fromAd(){
  const id=location.hash.slice(1);
  if(!/^[a-z0-9-]{1,40}$/.test(id))return;
  const response=await fetch('./data/feed.json',{cache:'no-cache'});
  if(!response.ok)return;
  const job=combineJobs(await response.json()).find(x=>x.id===id||x.aliases.includes(id));
  if(!job||roleEdited||val('role'))return;
  $('role').value=job.title.replace(/\s*[-–|]\s*Ariquemes\s*(?:[-/]\s*RO)?$/i,'').slice(0,160);
  $('origin').textContent='Cargo sugerido pelo anúncio de '+job.source+'. Ajuste se precisar.';
  $('origin').hidden=false;
  preview();
}

async function init(){
  try{
    const pdf=await window.PDFLib.PDFDocument.create();
    fonts=await Promise.all(fontNames.map(name=>pdf.embedFont(name)));
  }catch{fonts=null}
  preview();
  $('download').disabled=false;
  fromAd().catch(()=>{}); // O formulário também funciona sem a ficha da vaga.
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
else init();
