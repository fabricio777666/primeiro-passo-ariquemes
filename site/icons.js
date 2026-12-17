const strokes = {
  tune:'M3 6h4M11 6h10M3 12h11M18 12h3M3 18h5M12 18h9M9 4a2 2 0 1 1 0 4 2 2 0 1 1 0-4M16 10a2 2 0 1 1 0 4 2 2 0 1 1 0-4M10 16a2 2 0 1 1 0 4 2 2 0 1 1 0-4',
  resume:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 12h8M8 16h5M8 8h2',
  home:'M3 10 12 3l9 7v10H15v-7H9v7H3z',
  work:'M9 7V4h6v3M4 7h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V9q0-2 2-2ZM2 11q10 5 20 0M12 12v3',
  store:'M4 11v10h16V11M5 3h14l3 6a3.3 3.3 0 0 1-6.67 0 3.33 3.33 0 0 1-6.66 0A3.34 3.34 0 0 1 2 9ZM9 21v-5h6v5',
  heart:'M12 21 4 13C-2 7 6-1 12 6 18-1 26 7 20 13Z',
  calc:'M6 2h12q2 0 2 2v16q0 2-2 2H6q-2 0-2-2V4q0-2 2-2M8 7h8m-8 4h.2m3.8 0h.2m3.8 0h.2M8 14.5h.2m3.8 0h.2m3.8 0V18M8 18h.2m3.8 0h.2',
  search:'M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0Z',
  users:'M15 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M12 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4q5 3 0 7M18 14q4 1 4 6',
  wallet:'M20 8H5a2 2 0 0 1 0-4h13v4M3 6v12q0 2 2 2h15V8M21 12h-5a2 2 0 0 0 0 4h5z',
  arrow:'M4 12h15m-6-6 6 6-6 6',external:'M5 19 19 5M6 5h13v13',
  map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16m6-14v16',
  list:'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',
  sort:'M7 4v16l-4-4m14 4V4l4 4',
  pin:'M12 22S4 15 4 10a8 8 0 0 1 16 0c0 5-8 12-8 12ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  share:'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 4a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  x:'M5 5l14 14M19 5 5 19',
  bed:'M2 19V5m0 10h20v4M6 15v-5h5v5m0-6h7q4 0 4 4v2',
  size:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  game:'M7 6h10c4 0 6 10 4 12s-5-2-6-2H9c-1 0-4 4-6 2S3 6 7 6Zm1 3v5m-2.5-2.5h5m5 1h.1m2-2h.1',
  pc:'M3 4h18v12H3zm9 12v4m-5 0h10',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l4 2',
  route:'M3 19l8-5 5 7L21 3z'
};
export function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+strokes[name]+'"/></svg>';
}
export function facade(type, variant=0) {
  const palette = [
    ['#ffe9b7','#fc9a69','#fff5db','#edae50'],['#d9f1ec','#75caaf','#fff7dc','#50978b'],
    ['#e0e7ff','#99a9ec','#fff1cb','#7976cb'],['#ffded5','#f6b979','#fff4e9','#ed845c']
  ][variant%4];
  const [sky,wall,front,roof] = palette;
  const pane=(x,y)=>'<g transform="translate('+x+' '+y+')"><rect width="11" height="15" fill="#b4def7"/><path d="M5.5 0v15M0 6h11"/></g>';
  const house = '<path d="M13 83V54L41 29l31 25v29z" fill="'+front+'"/><path d="M69 82V53h29v29" fill="'+wall+'"/><path d="M9 54 40 24h34l29 31H68L40 31 14 58z" fill="'+roof+'"/><path d="m40 24 31 30M36 82V65a6 6 0 0 1 12 0v17" fill="'+wall+'"/>'+pane(20,59)+pane(53,59)+pane(78,61);
  const tower = '<path d="M24 84V20h42v64" fill="'+front+'"/><path d="M66 20h21v64H66z" fill="'+wall+'"/><path d="M20 16h71v6H20z" fill="'+roof+'"/><path d="M47 16V8h20v8" fill="'+front+'"/>'+[28,50].map(y=>pane(31,y)+pane(50,y)+pane(71,y)+'<path fill="'+roof+'" d="M21 '+(y+12)+'h47v5H21z"/>').join('')+'<path d="M38 84V70h14v14" fill="'+wall+'"/>';
  return '<svg class="drawing" aria-hidden="true" viewBox="0 0 110 96" stroke="#343854" stroke-width="1.45" stroke-linejoin="round"><path fill="'+sky+'" d="M-2-2h114v100H-2z"/><circle cx="89" cy="22" r="12" stroke="none" fill="#ffca50"/><path d="M0 31h33q-1-7-11-7-8-14-17 0H0" fill="white" stroke="none"/><path fill="#a5d9c2" stroke="none" d="M0 79q3-43 33-10t50 0q15-24 31 1v27H0"/>'+(type==='Casa'?house:tower)+'<path d="M0 80q-1-16 10-9 8-14 14 3 10-3 10 8h48q0-14 9-8 10-16 16 2h7v23H0" fill="#7fc29f"/><path d="M-2 84h115v14H-2" fill="#f9f0da"/><path d="M-2 91h115" stroke="#c5bfb8"/></svg>';
}
