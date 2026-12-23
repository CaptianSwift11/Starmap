// Starmap 2.16 deterministic science and survey UI, shared by the offline Studio and GM workspace.

'use strict';
const $=id=>document.getElementById(id),on=(id,fn)=>$(id).onclick=fn,esc=x=>String(x??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])),num=(x,n=2)=>Number(x.toFixed(n)),uid=()=> 'i'+crypto.getRandomValues(new Uint32Array(3)).join(''),TAU=2*Math.PI,R=TAU/360,AU=149597870.7,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),mix=(a,b,t)=>a+(b-a)*t,lerp=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)}),clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),epoch=Date.UTC(2342,2,17),stamp=h=>new Date(epoch+Math.round(h*60)*60000).toISOString().slice(0,16),date=h=>stamp(h).replace('T',' '),hours=s=>(Date.parse(s+'Z')-epoch)/36e5,fmt=h=>h>=48?num(h/24,1)+' d':num(h,1)+' h',km=x=>x<.01?num(x*AU,0).toLocaleString('en-US')+' km':num(x,4)+' AU';
const button=(name,action,id='',cls='')=>'<button class="'+cls+'" data-act="'+action+'" data-id="'+esc(id)+'">'+esc(name)+'</button>',kv=(k,v)=>'<div class="kv"><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div>',cap=s=>'<div class="cap label">'+esc(s)+'</div>',opt=(a,v)=>a.map(([id,n])=>'<option value="'+esc(id)+'" '+(id===v?'selected':'')+'>'+esc(n)+'</option>').join(''),select=(name,id,a,v)=>'<label>'+name+'<select id="'+id+'">'+opt(a,v)+'</select></label>',input=(name,id,v='',type='text',args='')=>'<label>'+name+'<input id="'+id+'" type="'+type+'" value="'+esc(v)+'" '+args+'></label>',number=(label,id,v,min=-1e7,max=1e7)=>input(label,id,v,'number','step="any" required min="'+min+'" max="'+max+'"'),row=(...args)=>'<div class="row">'+args.join('')+'</div>',cols=(...args)=>'<div class="cols">'+args.join('')+'</div>';
function period(b){if(b.fixed)return Infinity;if(b.period)return b.period;if(!b.r)return Infinity;let mass=b.parent?by(b.parent).m/332946:by(b.sys).m;return 365.25*Math.sqrt(b.r**3/mass)}
// r is the semi-major axis. a stores mean anomaly at the chart epoch.
function anomaly(b,h){
 let e=b.ecc||0,M=(b.a+(b.retro?-1:1)*15*h/period(b))*R%TAU
 if(!e)return M
 M=Math.atan2(Math.sin(M),Math.cos(M))
 let E=e<.8?M:Math.sign(M)*Math.PI
 for(let i=0;i<15;i++){let d=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));E-=d;if(Math.abs(d)<1e-12)break}
 return E
}
function orbitVector(b,h){
 let E=anomaly(b,h),e=b.ecc||0,w=e?(b.peri||0)*R:0,x=b.r*(Math.cos(E)-e),y=b.r*Math.sqrt(1-e*e)*Math.sin(E)
 return {x:x*Math.cos(w)-y*Math.sin(w),y:x*Math.sin(w)+y*Math.cos(w)}
}

function field(id){return $(id).value.trim()}
function val(id){return Number(field(id))}
function dialog(title,body,fn,label='Save'){
 pause();$('content').innerHTML='<h2>'+esc(title)+'</h2>'+body;$('error').textContent='';
 $('buttons').innerHTML='<button type="button" id="dismiss">'+(fn?'Cancel':'Close')+'</button>'+(fn?'<button class="primary" type="submit">'+esc(label)+'</button>':'');
 for(let id of ['at','home','reg','end1','end2','borderChoice'])searchSelect($('content').querySelector('#'+id));on('dismiss',()=>$('modal').close());
 $('form').onsubmit=async e=>{e.preventDefault();try{if(fn){let result=fn();if(result?.then){$('buttons').inert=true;try{await result}finally{$('buttons').inert=false}}}$('modal').close()}catch(err){$('error').textContent=err.message}};
 if(!$('modal').open)$('modal').showModal();$('modal').scrollTop=0
}

// A deterministic, cached galactic band with a branching dust lane.
function milkyWay(ctx){
 const mix=(a,b,t)=>a+(b-a)*t
 let seed=119
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 let grid=Float32Array.from({length:65536},rng)
 function noise(x,y){
 let i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
 u=u*u*(3-2*u);v=v*v*(3-2*v)
 let k=(i+j*256)&65535
 return mix(mix(grid[k],grid[k+1&65535],u),mix(grid[k+256&65535],grid[k+257&65535],u),v)
 }
 let c=document.createElement('canvas');c.width=820;c.height=480
 let g=c.getContext('2d'),im=g.createImageData(c.width,c.height)
 for(let j=0;j<c.height;j++)for(let i=0;i<c.width;i++){
 let x=i/c.width,y=j/c.height,n=0
 for(let f=6,amp=.54;f<=384;f*=2,amp*=.65)n+=amp*(noise(f*x,f*y*.64)-.5)
 let d=y-.83+.69*x+.065*Math.sin(5*x)+n*.16
 let glow=Math.exp(-d*d*15),core=Math.exp(-((x-.68)**2)*12-d*d*45)
 let dust=Math.exp(-((d+.015*Math.sin(x*19)+.08*n)**2)*370)
 let light=(glow*19+core*24)*Math.max(.05,.88+n*1.9)*(1-.87*dust)
 let k=(j*c.width+i)*4
 im.data[k]=8+light*(1.35+.54*core);im.data[k+1]=8+light*1.22;im.data[k+2]=7+light*.97;im.data[k+3]=255
 }
 for(let i=0;i<im.data.length;i+=4){let v=(im.data[i]+im.data[i+1]+im.data[i+2])/3;for(let k=i;k<i+3;k++)im.data[k]=.8*mix(im.data[k],v,.35)}
 g.putImageData(im,0,0);ctx.drawImage(c,0,0,W,H)
 for(let i=0;i<17500;i++){
 let x=rng(),y=i<4000?rng():.83-.69*x-.065*Math.sin(5*x)+(rng()+rng()+rng()-1.5)*.29
 let l=rng()**6;ctx.fillStyle=i%4?'#eee9dd':'#ffdcaf';ctx.globalAlpha=.09+.6*l
 ctx.fillRect(x*W,y*H,.5+l*.8,.5+l*.8)
 }
 ctx.globalAlpha=1
}

// Approximate field-star distribution. Colony selection is a campaign prior.
const spectra={M:['#ff8969',.34],K:['#ffc071',.76],G:['#fff2c5',1],F:['#edf5ff',1.25],A:['#bddaff',1.85],B:['#87adff',4],O:['#688cff',20]}
function sampleStar(u,kind){
 const limits=kind==='colony'?[.17,.62,.94,.998,1,1]:kind==='barren'?[.87,.93,.962,.987,.998,.99999]:[.76,.88,.956,.99,.998,.99999]
 return 'MKGFABO'[limits.filter(v=>u>=v).length]
}
function spectral(s){
 if(s.id==='Sol'&&!s.spectral&&s.m===1)return 'G'
 if(Object.hasOwn(spectra,s.spectral))return s.spectral
 if(!s.blank||s.m!==1)return 'MKGFABO'[[.6,.9,1.08,1.4,2.1,16].filter(t=>s.m>=t).length]
 let h=2166136261
 for(let c of s.id)h=Math.imul(h^c.charCodeAt(0),16777619)
 h=Math.imul(h^h>>>16,0x45d9f3b);h=Math.imul(h^h>>>16,0x45d9f3b)
 return sampleStar(((h^h>>>16)>>>0)/4294967296,s.unsuitable||outpost(s)?'barren':s.kind==='colony'?'colony':'field')
}
function luminosity(m){return m<.43?.23*m**2.3:m<2?m**4:1.4*m**3.5}
// Earth-mass runaway / maximum greenhouse, Kopparapu et al. 2014, Table 1.
// Estimate Teff by interpolating main-sequence anchors in log mass.
function climateBand(m){
 const anchors=[[.075,2350],[.1,2800],[.2,3200],[.34,3450],[.6,4050],[.76,4900],[.9,5450],[1,5780],[1.25,6450],[1.55,7400],[1.85,8700],[4,15000],[20,34000],[100,49000]]
 let i=anchors.findIndex(([x])=>x>=m)
 let [x,y]=anchors[Math.max(0,i-1)],temp=i<0?49000:i===0?y:Math.round(y+(anchors[i][1]-y)*Math.log(m/x)/Math.log(anchors[i][0]/x))
 let approx=temp<2600||temp>7200||m<.075,t=temp-5780,l=luminosity(m)
 let radius=(s,a,b,c,d)=>Math.sqrt(l/(s+t*(a+t*(b+t*(c+t*d)))))
 return {temp,approx,inner:approx?.95*Math.sqrt(l):radius(1.107,1.332e-4,1.58e-8,-8.308e-12,-1.931e-15),outer:approx?1.67*Math.sqrt(l):radius(.356,6.171e-5,1.698e-9,-3.198e-12,-5.575e-16)}
}
function zone(m){let b=climateBand(m);return num(b.inner,3)+' – '+num(b.outer,3)+' AU'+(b.approx?' · uncertain':'')}

// Reproducible seed mixing keeps neighbouring seed numbers independent.
function surveyRng(seed){
 let h=2166136261
 for(let c of seed)h=Math.imul(h^c.codePointAt(0),16777619)
 return ()=>{
 let t=h=h+0x6D2B79F5|0
 t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61)
 return ((t^t>>>14)>>>0)/4294967296
 }
}
const architectures={auto:'Weighted roll',sol:'Sol-like',rocky:'Sparse rocky worlds',chain:'Compact chain',mixed:'Mixed small planets',outer:'Cold giants',migrated:'Migrated giant',scatter:'Scattered giants'}
const bound27=(x,a,b)=>Math.min(b,Math.max(a,x))
function zonePosition(b,c){
 let near=b.a*(1-(b.ecc||0)),far=b.a*(1+(b.ecc||0))
 let state=far<c.inner?'Inside inner edge':near>c.outer?'Beyond outer edge':near>=c.inner&&far<=c.outer?'In HZ':'Crosses HZ'
 return state+(c.approx?' · uncertain':'')
}
function inBand27(b,c){return zonePosition(b,c).startsWith('In HZ')}
function touchesBand(b,c){return b.a*(1-(b.ecc||0))<=c.outer&&b.a*(1+(b.ecc||0))>=c.inner}
function spacing27(a,b,starEarth){
 let r=(a.a+b.a)/2*Math.cbrt((a.mass+b.mass)/(3*starEarth))
 let gap=Math.abs(a.a-b.a),clear=gap-a.a*(a.ecc||0)-b.a*(b.ecc||0)
 return {delta:gap/r,clear:clear/r}
}
function fitsOrbit(b,list,m,min=8){
 return list.every(o=>{
  let d=spacing27(b,o,332946*m)
  return d.delta>=min&&d.clear>=2.5
 })
}
function moonBounds(b,m){
 let rho=5.514*b.mass*(6371/b.radiusKm)**3
 // Fluid Roche estimate for a 2.5 g/cm³ moon and a prograde Hill margin.
 return {min:b.radiusKm?b.radiusKm*Math.max(2.7,2.6*Math.cbrt(rho/2.5))/AU:0,max:.39*b.a*(1-(b.ecc||0))*Math.cbrt(b.mass/(998838*m))}
}
function satellites27(b,m,seed,abundance=1){
 let rnd=surveyRng('sat/'+seed+'/'+b.name),big=b.mass>=30,n=big?2+Math.floor(7*rnd()):b.envelope?Math.floor(5*rnd()):Math.floor(3*rnd()**2)
 n=Math.round(n*abundance)
 let {min,max}=moonBounds(b,m),d=min*(1.22+rnd()),moons=[],budget=b.mass*(big?.00024:b.envelope?.001:.016)
 for(let i=0;i<n&&d<max;i++){
  let mass=+((.05+.63*rnd())*budget).toPrecision(6)
  if(mass<1e-8)break
  let radiusKm=Math.round(6371*Math.cbrt(5.514*mass/(1.7+rnd()*1.6)))
  let x={host:b.name,name:b.name+'-'+String.fromCharCode(97+i),kind:'Moon',type:'Moon',a:d,angle:Math.floor(360*rnd()),mass,radiusKm,year:365.25*Math.sqrt(d**3*332946/b.mass),ecc:0,peri:0}
  // Expand the orbit for massive neighbouring satellites.
  for(let k=0;k<15&&!fitsOrbit(x,moons,b.mass/332946,4);k++)x.a*=1.18
  if(x.a>=max||!fitsOrbit(x,moons,b.mass/332946,4))break
  x.year=365.25*Math.sqrt(x.a**3*332946/b.mass)
  moons.push(x);budget-=mass;d=x.a*(1.55+rnd()*.75)
 }
 return moons
}
function populate(model,seed,star,mode,mass){
 const rand=key=>surveyRng(key+'/'+seed),disk=rand('disk'),arch=rand('architecture'),rng=rand('worlds')
 const log=(r,l,h)=>l*(h/l)**r(),pick=(r,arr)=>arr[Math.floor(r()*arr.length)]
 const settings=model.settings||{},hab=mode==='colony'
 const solar=settings.style==='sol'
 const t=star||(solar&&!settings.rollStar?'G':sampleStar(rand('star')(),mode)),m=mass||spectra[t][1],l=luminosity(m),scale=Math.sqrt(l),band=climateBand(m)
 const tune=settings.tune||{},spacing=tune.spacing??6,weight=tune.weight??1
 const average=tune.average??(solar?8:tune.spread!=null?5:null),spread=tune.spread??2
 const requested=average==null?null:bound27(average+Math.floor(rand('count')()*(spread*2+1))-spread,1,16)
 const metalRoll=+(0.8*(disk()+disk()-1)-.08).toFixed(2)
 const metal=settings.metal??metalRoll,gasRoll=1.4+disk()*6.6
 const age=+(Math.max(.000001,Math.min(12,9*m/l)*(.05+.95*disk()))).toPrecision(3)
 const gas=+Math.min(gasRoll,age*900).toPrecision(3)
 const solids=Math.max(1,Math.round(48*m**.74*10**metal*log(disk,.48,2.3)))
 const snow=2.7*scale*log(disk,.82,1.32)
 // Tunable campaign priors. The correlated disk variables influence core growth.
 const chance=bound27(.212*Math.min(m,1.5)**.84*10**(.83*metal)*(gas/4.7)**.45,0,.72)
 const giantRoll=arch()<chance*(tune.giants??1)
 let style=settings.style||'auto'
 if(style==='auto')style=giantRoll?(arch()<.14?'migrated':arch()<.16?'scatter':'outer'):pick(arch,['rocky','chain','chain','mixed','mixed','mixed'])
 const config={version:'2.16.0',seed:String(seed),mode,star:t,mass:m,settings:{...settings},pattern:architectures[style],metal,age,gas,solids,snow}
 const planets=[],extras=[],moons=[],circular=settings.circular
 const eccentricity=(r,spread)=>circular?0:Math.max(.001,+Math.min(.47,(tune.eccentricity??1)*spread*Math.sqrt(-2*Math.log(1-r()))).toFixed(4))
 function make(r,a,mass,radius,type,formation,ecc,envelope=false,kind='Planet'){
  return {a,mass:+mass.toPrecision(6),radiusKm:Math.max(1,Math.round(radius)),angle:Math.floor(360*r()),ecc,peri:ecc?Math.floor(360*r()):0,kind,type,formation,envelope,flux:l/a**2,year:365.25*Math.sqrt(a**3/m),host:''}
 }
 if(solar){
  // Anchor the inner / outer sequence, but let each disk set its own scale.
  let r=rand('analogues'),inner=log(r,.65,1.02),outer=log(r,.82,1.48)
  let rocky=bound27(Math.round(requested*.5+r()*2-1),2,6)
  let gas=bound27(1+Math.floor(r()*3),1,Math.max(1,requested-rocky-1))
  let slots=[[log(r,1.02,1.29),1,6371,'Rocky planet']]
  let orbit=log(r,4.65,6.1)*outer
  for(let j=0;j<gas;j++){
   slots.push([orbit,log(r,65,360),64000,'Gas giant'])
   orbit*=log(r,1.84,2.37)
  }
  if(rocky>=3)slots.push([mode==='barren'?log(r,1.99,2.25):log(r,1.5,1.98),log(r,.09,.72),4100,'Rocky planet'])
  for(let j=0;j<Math.max(1,rocky-(rocky>=3?2:1));j++){
   slots.push([inner*.77/1.75**j,log(r,.07,1.12),4800,'Hot rock'])
  }
  for(let j=0;j<requested-rocky-gas;j++){
   slots.push([orbit,log(r,11,21),24500,'Ice giant'])
   orbit*=log(r,1.48,1.87)
  }
  for(let [index,[base,mass0,size,type]] of slots.entries()){
   if(planets.length>=requested)break
   let env=mass0>10,ratio=log(r,.8,1.2)*weight
   if(type==='Ice giant')ratio=Math.min(ratio,29/mass0)
   if(!env)size=6371*mass0**.27*log(r,.94,1.06)
   for(let attempt=0;attempt<24;attempt++){
    let a=base*scale*log(r,.91,1.09)
    if(!index)a=mode==='barren'?scale*log(r,.17,.47):bound27(a,band.inner*1.065,band.outer*.92)
    let ecc=Math.min(index?.14:.05,eccentricity(r,index?.048:.027))
    let b=make(r,a,mass0*ratio,size*ratio**(mass0>30?.06:.27),type,env?'Outer disk accretion':'Rocky core',ecc,env)
    if(!env&&mode==='barren'&&touchesBand(b,band)||!fitsOrbit(b,planets,m,spacing))continue
    planets.push(b);break
   }
  }
 }
 if(hab&&!planets.some(b=>inBand27(b,band)&&!b.envelope)){
  let r=rand('candidate'),a=log(r,band.inner*1.09,band.outer*.91),mass=bound27(log(r,.42,3.9)*weight,.1,4.95)
  planets.push(make(r,a,mass,6371*mass**.27*(.95+.09*r()),mass>1.8?'Super-Earth':'Rocky planet','Temperate rocky core',Math.min(.07,eccentricity(r,.029))))
 }
 if(['outer','migrated','scatter'].includes(style)){
  let r=rand('giants'),n=style==='scatter'?2+(r()<.23):1+(r()<.17)
  for(let i=0;i<n;i++){
   if(requested&&planets.length>=requested)break
   let migrated=!i&&style==='migrated',hot=migrated&&r()<.205*Math.min(1,m),temperate=migrated&&!hot&&r()<.34&&!settings.reserve
   let mass=Math.max(30,weight*log(r,48,Math.min(1800,200+solids*13)))
   for(let k=0;k<56;k++){
    let a=hot?Math.cbrt(m*(log(r,2.3,9.9)/365.25)**2):temperate&&k<12?log(r,band.inner*1.08,band.outer*.92):migrated?log(r,band.inner*.14,band.inner*.8):snow*log(r,.76,6.5)
    // Keep warm migrants out of the separately drawn short-period population.
    if(!hot&&migrated&&365.25*Math.sqrt(a**3/m)<=10)continue
    if(a<.014*Math.max(.3,m**.75))continue
    let ecc=eccentricity(r,hot?.015:style==='scatter'?.19:.065)
    let radius=6371*bound27(10.7*(mass/300)**.055*(.93+.14*r())*(hot?1.15:1),7.2,15.2)
    let b=make(r,a,mass,radius,'Gas giant',migrated?'Inward migration':style==='scatter'?'Giant scattering':'Outer disk accretion',ecc,true)
    if(settings.reserve&&touchesBand(b,band))continue
    if(!fitsOrbit(b,planets,m,spacing))continue
    b.type=giantClass(b,band)
    planets.push(b);break
   }
  }
 }
 let compact=style==='chain',sparse=style==='rocky',base=log(rng,.25,Math.min(5,1+solids*.08))
 let target=sparse?1+Math.floor(4*rng()):compact?4+Math.floor(5*rng()):style==='migrated'?1+Math.floor(5*rng()):3+Math.floor(6*rng())
 if(requested)target=Math.max(0,requested-planets.length)
 let budget=Math.max(1,solids-planets.reduce((n,p)=>n+Math.min(9,p.mass),0))
 let ratio=log(rng,1.36,1.83),first=scale*log(rng,.045,.24),clusterGas=rng()<.39
 for(let j=0;j<target;j++){
  let size=weight*(compact?base*log(rng,.67,1.48):log(rng,.065,5))
  for(let k=0;k<35;k++){
   let a=compact&&k<15?first*ratio**j*log(rng,.92,1.08):log(rng,scale*.06,snow*(sparse?1.7:7.5))
   if(a<.012*Math.max(.3,m**.75))continue
   let cold=a>snow,env=!sparse&&(compact?clusterGas:rng()<(cold?.42:.2))&&budget>=6
   let mass=Math.min(budget,env?(compact?bound27(size*4,5.2,18):bound27(weight*log(rng,5.2,23),5.2,29)):Math.min(4.95,size))
   if(mass<.035)break
   let radius=6371*(env?2.95*(mass/10)**.32*log(rng,.83,1.22):mass**.27*(cold?1.15:1)*log(rng,.94,1.05))
   let b=make(rng,a,mass,radius,env?(cold?'Ice giant':'Sub-Neptune'):cold?'Ice world':mass>=1.8?'Super-Earth':a<.24*scale?'Lava world':a<band.inner?'Hot rock':'Rocky planet',env?'Gas-bearing core':cold?'Ice-rich core':'Rocky core',eccentricity(rng,compact?.03:.05),env)
   if(!env&&mode==='barren'&&touchesBand(b,band))continue
   if(!fitsOrbit(b,planets,m,Math.max(spacing,k<20?10:7)))continue
   planets.push(b);budget-=b.mass;break
  }
 }
 planets.sort((a,b)=>a.a-b.a)
 const names='I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI'.split(' ')
 for(let [i,p] of planets.entries()){
  p.name=names[i]||String(i+1)
  if(settings.moons!==false)moons.push(...satellites27(p,m,seed,tune.moons))
 }
 let debris=rand('debris'),nBelts=settings.belts==='off'?0:solar||settings.belts==='on'?1:debris()<.56?1+(debris()<.22):0
 for(let i=0;i<nBelts;i++){
  for(let k=0;k<40;k++){
   let a=solar&&k<20?scale*log(debris,2.4,3.15):snow*log(debris,i?3.5:.52,i?16:2.2)
   if(!beltClear(a,[...planets,...extras],m))continue
   let belt=make(debris,a,0,0,'Asteroid belt','Residual debris',0,false,'Belt')
   belt.name='Belt '+(i+1);belt.radiusKm=0;extras.push(belt)
   let count=tune.dwarfs??((solar||settings.belts==='on'?1:0)+Math.floor(4*debris()))
   for(let j=0;j<count;j++){
    let r=210+Math.floor(670*debris()),d=make(debris,a*(1+.055*((j+.5)/count-.5)),.4*(r/6371)**3,r,'Belt dwarf','Residual debris',0,false,'Dwarf planet')
    d.name='D'+(i+1)+'-'+(j+1);d.belt=belt.name;extras.push(d)
   }
   break
  }
 }
 for(let i=0;i<model.routes;i++){
  let b=make(rand('gate'+i),scale*(3.2+i*.5),0,0,'Public pair','',0,false,'Gate')
  b.name='Gate '+(i+1);b.radiusKm=0;extras.push(b)
 }
 return {...model,star:t,m,l,bodies:[...planets,...extras],moons,hab,mode,config,band,requested,zone:zone(m)}
}
function giantClass(b,band){
 return inBand27(b,band)?'Temperate giant':b.year<=10?'Hot giant':b.a<band.inner?'Warm giant':'Gas giant'
}
function beltClear(a,others,m){
 return others.every(b=>Math.abs(b.a-a)>a*.0375+b.a*((b.ecc||0)+(b.kind==='Planet'?3*Math.cbrt(b.mass/(998838*m)):.0375)))
}

function lightDuration(seconds){
 if(!Number.isFinite(seconds))return '—'
 let ticks=Math.round(seconds*100),parts=[]
 for(let [unit,size] of [['yr',31557600],['d',86400],['h',3600],['min',60]]){
 let n=Math.floor(ticks/(size*100));ticks-=n*size*100
 if(n)parts.push(n+' '+unit)
 }
 if(ticks||!parts.length)parts.push(!ticks&&seconds>0?'<0.01 s':ticks/100+' s')
 return parts.join(' ')
}
function inSurveyZone(b,m){
 return inBand27(b,m.band)
}
function surveyCandidate(b,m){
 return b.kind==='Planet'&&b.mass>0&&b.mass>=.1&&b.mass<=5&&!b.envelope&&!/giant|neptune/i.test(b.type)&&inSurveyZone(b,m)
}
function surveyState(existing){
 const local=existing?worlds(existing.id):[],roots=local.filter(b=>!b.parent&&b.type==='Planet')
 const protectedIds=new Set(),kept=new Map(),originals=[],replaced=new Set()
 let refs=new Set([...P.characters.flatMap(c=>[c.at,c.origin,...(c.moves||[]).map(x=>x.at)]),...P.ships.map(s=>s.home),...[...P.events,...P.signals].flatMap(linkIds)])
 for(let o of roots){
 let kids=local.filter(b=>b.parent===o.id),family=[o,...kids]
 if(family.some(x=>x.planetProfile||x.note||x.group||x.gm||refs.has(x.id)||used(x.id)||x!==o&&x.type!=='Moon')||local.some(x=>kids.some(y=>x.parent===y.id)))protectedIds.add(o.id)
 const shape=(b,host='')=>({source:b.id,name:b.name,kind:b.type,type:b.description||b.type,a:b.r,mass:b.m,angle:b.a,radiusKm:b.radiusKm,host,year:period(b),ecc:b.ecc||0,peri:b.peri||0,fixed:b.fixed,formation:b.formation,envelope:b.envelope})
 let entry={body:shape(o),moons:kids.filter(x=>x.type==='Moon').map(x=>shape(x,o.name))}
 originals.push(entry);kept.set(o.id,entry)
 }
 function compose(m,addMore,seed){
 let planets=m.bodies.filter(b=>b.kind==='Planet'),extras=m.bodies.filter(b=>b.kind!=='Planet')
 const saved=[...kept.values()],retained=originals.filter(x=>!replaced.has(x.body.source))
 let fixed=[...retained,...saved.filter(x=>!x.body.source)]
 let newBodies=[],newMoons=[],taken=new Set(local.map(x=>x.name))
 for(let {body,moons} of fixed){
 let b={...body}
 b.flux=b.a?m.l/b.a**2:0
 // Only change the generator's exact classification strings, never free text.
 if(!inSurveyZone(b,m)){
  let neutral={'Ocean candidate · HZ':'Rocky planet','Temperate rock · HZ':'Rocky planet','Temperate super-Earth · HZ':'Super-Earth'}
  if(Object.hasOwn(neutral,b.type))b.type=neutral[b.type]
 }
 if(!b.source||!by(b.source).period&&!by(b.source).fixed)b.year=365.25*Math.sqrt(b.a**3/m.m)
 if(b.formation&&b.envelope&&b.mass>=30&&['Gas giant','Warm giant','Hot giant','Temperate giant'].includes(b.type)){
  b.type=giantClass(b,m.band)
 }
 newBodies.push(b);newMoons.push(...moons.map(x=>({...x})))
 }
 let count=roots.length&&!addMore?Math.max(0,replaced.size-saved.filter(x=>!x.body.source).length):Infinity
 if(count===Infinity&&m.requested!=null)count=Math.max(0,m.requested-newBodies.length)
 // A reused Roman numeral isn't the same planet after a reroll. The
 // distance check below protects locked orbits and name conflicts get primes.
 let candidates=planets.slice()
 let belts=local.filter(o=>o.type==='Belt').map(o=>o.r)
 let order=(a,b)=>Number(m.hab&&surveyCandidate(b,m))-Number(m.hab&&surveyCandidate(a,m))||Number(b.mass>=30)-Number(a.mass>=30)
 candidates.sort(order)
 for(let pass=0;pass<12&&count>0;pass++){
 let source=pass?populate({routes:0,settings:m.settings},seed+'#'+pass,m.star,m.mode,m.m):m
 if(pass)candidates=source.bodies.filter(b=>b.kind==='Planet').sort(order)
 for(let b of candidates){
 if(count<=0)break
 if(!fitsOrbit(b,newBodies,m.m,m.settings?.tune?.spacing??6)||belts.some(r=>!beltClear(r,[b],m.m)))continue
 let name=b.name
 while(taken.has(m.name+' '+name)||newBodies.some(x=>x.name===name))name+='′'
 newBodies.push({...b,name})
 for(let x of source.moons.filter(x=>x.host===b.name))newMoons.push({...x,name:name+x.name.slice(b.name.length),host:name})
 count--
 }
 if(!Number.isFinite(count))break
 }
 m.warnings=[]
 let warn=msg=>m.warnings.push(msg)
 const dropped=extras.filter(b=>b.kind==='Belt'&&!beltClear(b.a,newBodies,m.m)).map(b=>b.name)
 extras=extras.filter(b=>!dropped.includes(b.name)&&!dropped.includes(b.belt))
 if(m.settings?.belts==='on'&&!extras.some(b=>b.kind==='Belt')&&!belts.length)warn('No clear orbit for the requested belt.')
 for(let i=0;i<newBodies.length;i++){
  let b=newBodies[i]
  if(m.settings?.reserve&&b.mass>=30&&touchesBand(b,m.band))warn(b.name+' is locked across the reserved zone.')
  if(m.mode==='barren'&&surveyCandidate(b,m))warn(b.name+' is a locked rocky candidate.')
  for(let other of newBodies.slice(i+1)){
   let d=spacing27(b,other,332946*m.m)
   if(d.clear<=0||d.delta<3.465)warn(b.name+' and '+other.name+(d.clear<=0?' have overlapping radial ranges.':' are only '+num(d.delta,2)+' mutual Hill radii apart.'))
  }
  if(b.mass&&b.a){
   let bounds=moonBounds(b,m.m)
   for(let x of newMoons.filter(x=>x.host===b.name)){
    if((b.radiusKm&&x.a*(1-(x.ecc||0))<bounds.min)||x.a*(1+(x.ecc||0))>=bounds.max)warn(x.name+' is outside the estimated safe moon range.')
   }
  }
 }
 if(m.settings?.style==='migrated'&&!newBodies.some(b=>b.formation==='Inward migration'))warn('No migrated giant fits the available orbits.')
 if(['outer','scatter'].includes(m.settings?.style)&&!newBodies.some(b=>b.mass>=30))warn('No giant fits the available orbits.')
 m.fixedCount=fixed.length
 m.bodies=[...newBodies.sort((a,b)=>a.a-b.a),...extras];m.moons=newMoons
 m.candidate=newBodies.some(b=>surveyCandidate(b,m))
 m.remove=originals.filter(x=>replaced.has(x.body.source)).flatMap(x=>[x.body,...x.moons]).map(b=>b.source)
 }
 return {originals,protectedIds,kept,replaced,compose}
}

function surveyGraphic(m,local){
 const z=m.config,c=m.band
 return '<div class="orbitalStrip"><div class="spread"><b>'+esc(z.pattern)+'</b><div class="rulerTools"><button type="button" id="rulerHome">Star</button><button type="button" id="rulerHZ">HZ</button><button type="button" id="rulerMinus" aria-label="Zoom ruler out">−</button><button type="button" id="rulerPlus" aria-label="Zoom ruler in">+</button></div></div>'+
 '<div class="auWindow"><canvas id="skyStrip"></canvas><div id="auTrack" tabindex="0" aria-label="Linear distance in AU. Scroll horizontally."><div id="auSpace"><svg id="auRuler" role="img" aria-label="Planet orbits on a linear AU ruler"></svg></div></div></div>'+
 '<div class="spread rulerFoot"><small id="auReadout"></small><small>Green HZ · gold gas giants · striped belts</small></div></div>'+
 '<details class="formation"><summary>Formation history · '+z.age+' Gyr · '+c.temp+' K · '+Math.round(fahrenheit(c.temp))+' °F</summary>'+
 kv('Metallicity',z.metal+' dex')+kv('Initial solids',z.solids+' M⊕')+kv('Disk gas lifetime',z.gas+' Myr')+kv('Estimated disk ice line',num(z.snow,3)+' AU')+
 '<small>Illustrative disk history. The green band estimates present heating for a rocky Earth analogue.'+(c.approx?' Temperature outside the fitted range. Treat this band as uncertain.':'')+'</small></details>'
}
var surveyResize
function bindRuler(m,local){
 surveyResize?.disconnect()
 const track=$('auTrack'),space=$('auSpace'),svg=$('auRuler'),canvas=$('skyStrip')
 const planets=m.bodies.filter(b=>b.kind==='Planet'&&b.a>0)
 const belts=[...m.bodies.filter(b=>b.kind==='Belt').map(b=>b.a),...local.filter(b=>b.type==='Belt'&&b.r>0).map(b=>b.r)]
 const c=m.band,last=Math.max(1,Math.ceil(Math.max(c.outer,...planets.map(b=>b.a*(1+(b.ecc||0))),...belts)))
 let w=0,scale=0,ratio=1,margin=32
 function paint(){
  if(!w)return
  let offset=track.scrollLeft*ratio,px=a=>margin+a*scale-offset
  let left=Math.max(0,(offset-margin)/scale),right=Math.min(last,(offset+w-margin)/scale)
  let html='',line=(x,y,X,Y,color,width=1)=>'<path d="M'+x+' '+y+'L'+X+' '+Y+'" stroke="'+color+'" stroke-width="'+width+'"/>'
  let label=(x,y,s,color='#f0eee7')=>'<text x="'+x+'" y="'+y+'" fill="'+color+'">'+esc(String(s))+'</text>'
  if(right>=c.inner&&left<=c.outer){
   let a=Math.max(0,px(c.inner)),b=Math.min(w,px(c.outer))
   html+='<rect x="'+a+'" y="6" width="'+Math.max(0,b-a)+'" height="108" fill="#598452" opacity=".35"/>'
   if(b-a>=23)html+=label((a+b)/2,15,'HZ','#bbef9c')
  }
  for(let a of belts)if(px(a)>-5&&px(a)<w+5)html+='<path d="M'+px(a)+' 9v103" stroke="#b89d73" stroke-width="7" stroke-dasharray="2 3"/>'
  html+=line(Math.max(0,px(0)),63,Math.min(w,px(last)),63,'#988f83')+line(Math.max(0,px(0)),116,Math.min(w,px(last)),116,'#bdb19f')
  if(px(0)>-15)html+='<circle cx="'+px(0)+'" cy="63" r="11" fill="'+spectra[m.star][0]+'"/>'
  const divisions=scale>=512?32:scale>=190?16:scale>=56?8:4
  for(let i=Math.floor(left*divisions);i<=Math.ceil(right*divisions);i++){
   let a=i/divisions,x=px(a),h=i%divisions===0?17:i%(divisions/2)===0?11:i%(divisions/4)===0?7:4
   html+=line(x,116,x,116+h,h===17?'#fcf6ed':'#ad9f90')
   if(h===17)html+=label(x,148,a)
   else if(scale>=Math.max(150,32*(String(last).length+3))&&h>=7||scale>=Math.max(78,16*(String(last).length+2))&&h===11)html+=label(x,148,a,'#c8bfae')
  }
  let lanes=[-22,-22,-22,-22],ends=[-22,-22,-22,-22]
  for(let [i,b] of planets.entries()){
   let p=px(b.a),e=b.ecc||0,r=bound27(5*Math.pow((b.radiusKm||6371)/6371,.42),3,11)
   if(px(b.a*(1+e))<-15||px(b.a*(1-e))>w+15)continue
   let color=b.mass>=30?'#ffbb76':b.envelope?'#d8adbf':surveyCandidate(b,m)?'#aed78b':'#e4dccf'
   let lane=lanes.findIndex(end=>p>end+r+3)
   if(lane<0)lane=i%4
   let y=[48,80,25,101][lane]
   lanes[lane]=p+r
   html+='<g><title>'+esc(b.name+' · '+b.type+' · '+num(b.a,5)+' AU')+'</title>'+line(p,63,p,y,color)+line(px(b.a*(1-e)),63,px(b.a*(1+e)),63,color,3)+'<circle cx="'+p+'" cy="'+y+'" r="'+r+'" fill="'+color+'" stroke="#111"/>'
   let name=b.name.length>7?String(i+1):b.name
   if(p>ends[lane]+9&&p+r+10<w){
    html+=label(p+r+5+name.length*3.5,y+4,name)
    ends[lane]=p+r+6+name.length*7
    lanes[lane]=ends[lane]
   }
   html+='</g>'
  }
  svg.innerHTML=html
  $('auReadout').textContent=num(left,2)+' – '+num(right,2)+' AU  ·  1/'+divisions+' AU ticks'
 }
 function resize(zoom,center){
  w=track.clientWidth
  if(!w)return
  const min=Math.max(26,8*String(last).length+6,(w-2*margin)/last)
  scale=bound27(zoom||min,min,Math.max(4096,min))
  const width=last*scale+2*margin,actual=Math.min(4000000,Math.ceil(width))
  ratio=width>w?(width-w)/Math.max(1,actual-w):1
  space.style.width=actual+'px';svg.setAttribute('width',w)
  track.scrollLeft=center==null?0:Math.max(0,(margin+center*scale-w/2)/ratio)
  $('rulerMinus').disabled=scale<=min
  $('rulerPlus').disabled=scale>=4096
  canvas.width=w;canvas.height=155
  if(skyLayer)canvas.getContext('2d').drawImage(skyLayer,0,0,w,155)
  paint()
 }
 track.onscroll=paint
 on('rulerHome',()=>resize(0))
 on('rulerHZ',()=>resize((w-2*margin)/(1.6*c.outer),(c.inner+c.outer)/2))
 for(let [id,factor] of [['rulerMinus',.5],['rulerPlus',2]])on(id,()=>resize(scale*factor,(track.scrollLeft*ratio+w/2-margin)/scale))
 resize()
 surveyResize=new ResizeObserver(()=>{if(w!==track.clientWidth)resize()})
 surveyResize.observe(track)
}

// Seeded campaign estimates, not a numerical climate or radiation simulation.
function planetContext(o,ref=by,orbitPeriod=period){
 const star=ref(o.sys),cfg=star.survey,sol=star.id==='Sol'
 let root=o
 while(root.parent)root=ref(root.parent)
 const relics=P.overlays?.find(z=>z.id==='relics')
 const m=star.blank&&star.m===1&&!star.spectral?spectra[spectral(star)][1]:star.m
 const rng=surveyRng('stellar/'+star.id)
 const age=cfg?.age??(sol?4.57:+(Math.min(10,9*m/luminosity(m))*(.15+.76*rng())).toPrecision(3))
 const metal=cfg?.metal??(sol?0:+(rng()*.72-.42).toFixed(2))
 const known={Earth:6371,Venus:6052,Mercury:2440,Mars:3390,Jupiter:69911,Saturn:58232,Uranus:25362,Neptune:24622,Pluto:1188,Luna:1737}
 const mass=o.m||((o.radiusKm||known[o.id]||250)/6371)**3*.6
 const radius=o.radiusKm||known[o.id]||Math.round(6371*mass**(mass>10?.43:.27))||1
 const type=o.description||''
 const kind=/ice giant/i.test(type)||['Neptune','Uranus'].includes(o.id)?'iceGiant':
  /neptune/i.test(type)?'mini':o.envelope||/giant/i.test(type)||mass>=10&&!/rock|earth/i.test(type)?mass>=30?'gas':'mini':
  /ice world|icy/i.test(type)?'ice':'rock'
 return {waterModel:1,colony:cfg?.mode?cfg.mode==='colony':star.kind==='colony',m,mass,radius,age,metal,kind,estimated:!cfg&&!sol,unknown:!o.m||!(o.radiusKm||known[o.id]),
  distance:root.r,e:root.ecc||0,year:orbitPeriod(root),month:o.parent?orbitPeriod(o):0,fixed:!!root.fixed,
  snow:cfg?.snow??2.7*Math.sqrt(luminosity(m)),relics:!!relics&&inside(star,relics),
  earth:o.id==='Earth',settled:population(star)>0,formation:o.formation||type||o.type}
}
const planetKinds={rock:'Rocky',ice:'Ice-rich',gas:'Gas giant',iceGiant:'Ice giant',mini:'Sub-Neptune'}
const lifeStages={none:'Lifeless',microbial:'Microbial',multi:'Multicellular',complex:'Complex ecosystems',rich:'Diverse complex ecosystems'}
const foodRatings=[
 [10,'No'],[20,'Difficult Extractable Nutrients'],[35,'Extractable Nutrients'],[50,'Easily Extractable Nutrients'],
 [60,'Severe Stomach Discomfort or Other Symptoms'],[75,'Potential Stomach Discomfort or Mild Symptoms'],
 [95,'Acceptable'],[101,'Earth-Like']
]
const foodRating=score=>foodRatings.find(([limit])=>score<limit)[1]
const fahrenheit=k=>(k-273.15)*1.8+32
const shortTemp=k=>Math.round(k-273.15)+' °C · '+Math.round(fahrenheit(k))+' °F'
// Campaign distributions. Keep development, food and soil on independent seed streams.
function biosphere(rand,{age,earth,giant,liquid,subsurface,mean,lo,hi,radiation,water,pressure,oxygen,metal,active,mode}){
 const reference=earth&&liquid&&oxygen
 const surface=liquid&&mean<345,temperate=surface&&mean>=270&&mean<=315
 const refuge=subsurface||(!giant&&water>1&&pressure>.00612&&lo<330&&hi>273&&mean<360)
 const sheltered=!surface&&!giant
 const niche=giant?'Cloud layers':surface?'Surface waters and shores':subsurface?'Subglacial ocean':refuge?'Seasonal melt pools':'Isolated refuges · setting override'
 const chance=giant?.025:surface?(temperate?.87:.54):refuge?.4:0
 const forced=mode&&mode!=='none'
 let stage='none'
 if(mode!== 'none'&&(forced||reference||age>.18&&rand('presence')()<chance)){
  const maturity=bound27(age/3.5,.07,1)
  const suitability=(temperate?1:surface?.66:.48)*(radiation>.5?.55:1)*(oxygen?1:.78)
  const roll=rand('development')()/((mode==='any'?Math.max(.5,maturity*suitability):maturity*suitability))
  stage=reference?'rich':roll<.19?'rich':roll<.50?'complex':roll<.77?'multi':'microbial'
  if(forced&&mode!=='any')stage=mode
 }
 const living=stage!=='none'
 const forms=giant?['Aerosol colonies','Floating filter feeders','Drifting grazers and hunters','Layered cloud reefs and migrating flocks']:
  sheltered?['Mineral films','Ribbon colonies','Grazers and burrowing predators','Branching reef colonies and food webs']:
  ['Microbial mats and plankton','Colonial fronds and simple grazers','Canopy analogues, grazers and predators','Diverse producers, pollinators and predators']
 const level=['microbial','multi','complex','rich'].indexOf(stage)
 const bio=rand('compatibility'),p=bio()
 const range=p<.72?[0,34]:p<.93?[35,59]:p<.995?[60,94]:[95,100]
 const compatibility=!living?null:reference?100:range[0]+Math.floor(bio()*(range[1]-range[0]+1))
 const food=living?foodRating(compatibility):'No native food'
 // Soil describes the substrate under controlled growing conditions, independent of outdoor weather.
 const soilRoll=rand('substrate')
 const fertility=bound27(7*Math.log10(metal)+(active?4:0)+(water<1?-9:0),-18,12)
 const soil=giant||mean>=1550?null:reference?100:soilRoll()<.075?Math.floor(soilRoll()*101):
  bound27(Math.round(.73*(compatibility??0)+10+fertility+24*(soilRoll()+soilRoll()-1)),0,100)
 const rows={'Biosphere':lifeStages[stage],...(living?{'Habitat':niche,'Typical life':forms[level],
  'Potential energy source':giant?'Light and atmospheric chemistry':sheltered?'Chemical gradients':'Starlight and chemical gradients'}:{}),
  'Biological compatibility':living?compatibility+'%':'No biosphere','Safe to eat?':food,
  'Soil for Earth plants':soil==null?'No solid soil':soil+'%',
  ...(soil!=null?{'Growing conditions':temperate&&pressure>.45&&radiation<.15?'Temperate surface · verify local conditions':'Controlled environment recommended'}:{})}
 return {stage,compatibility,food,soil,rows}
}
// The survey has no terrain yet. Integrate a second-order temperature
// gradient over equal-area bands in sin(latitude). The globe resolves
// actual coastlines, currents and seasons when the terrain is available.
function openWaterFraction(mean,pressure,boil,tilt,flux,albedo){
 if(pressure<.00612)return 0
 const equator=22*Math.sqrt(flux)*(1-albedo)/.7/(1+.34*pressure)*(1-1.5*Math.sin(tilt*Math.PI/180)**2)
 let open=0
 for(let i=0;i<128;i++){
  const t=mean+equator*(1-3*((i+.5)/128)**2)
  if(t>=271.3&&t<boil)open++
 }
 return open/128
}
function planetModel(c,seed,u={}){
 const rand=key=>surveyRng('planet/'+key+'/'+seed),r=rand('climate'),mag=rand('field'),geo=rand('geology'),life=rand('life')
 const pick=(rng,a)=>a[Math.floor(rng()*a.length)],log=(a,b,key)=>a*(b/a)**rand(key)()
 const n=x=>Number(x.toPrecision(4)).toString(),pct=x=>n(x)+'%',temp=k=>n(k)+' K · '+n(k-273.15)+' °C · '+n(fahrenheit(k))+' °F'
 const kind=u.kind||c.kind,giant=['gas','iceGiant','mini'].includes(kind),earth=c.earth&&kind==='rock'
 const a=c.distance,e=c.e,L=luminosity(c.m)
 if(!(a>0))throw Error('Set a positive distance from the star before generating a climate.')
 const flux=L/a**2/Math.sqrt(1-e*e),gravity=c.mass*(6371/c.radius)**2,escape=11.186*Math.sqrt(c.mass*6371/c.radius)
 const cold=kind==='ice'||a>c.snow,metal=10**bound27(c.metal,-1.5,.7)
 const activity=bound27((c.m<.6?3:1)*Math.sqrt(4.57/Math.max(.04,c.age)),.4,15)
 const locked=c.month?Number.isFinite(c.month):!c.fixed&&a<.12*c.m**.45&&c.age>.4
 const rotation=u.rotation??(earth?23.93:locked?24*(c.month||c.year):giant?log(7,23,'day'):log(7,160,'day'))
 const tilt=u.tilt??(earth?23.44:locked?r()*6:r()<.12?70+r()*105:r()*43)
 const retention=escape/Math.max(.05,Math.sqrt(flux**.5*activity))
 const band=climateBand(c.m),modern=c.waterModel===1
 const temperateOrbit=modern&&!earth&&kind==='rock'&&c.mass>=.01&&a>=band.inner&&a<=band.outer
 // Select a volatile inventory, not a guaranteed coastline. Shallow
 // reservoirs and ocean worlds are tails of the distribution.
 const reservoir=rand('reservoir')()
 // Cumulative weights for trace, arid, scattered, continental, ocean
 // and flooded inventories, calibrated after retention and ice losses.
 const cuts=c.colony?[.089,.235,.36,.615,.855]:[.164,.34,.48,.65,.83]
 const bin=cuts.filter(x=>reservoir>=x).length
 const depth=[.03,22,232,1124,3541,6591,18000]
 const retained=temperateOrbit?log(depth[bin],depth[bin+1],'water')*Math.min(1,retention/5):0
 const buffered=temperateOrbit&&retention>=2.4&&rand('buffer')()<(c.colony ? .81 : .29)
 const inventory=(giant?u.deep:u.water)??(earth?2700:giant?Math.min(100,log(.03,2,'deep')*metal):temperateOrbit?retained:cold?log(100,200000,'ice'):log(.01,18000,'water')*Math.min(1,retention/6))
 const water=giant?inventory:Math.min(inventory,c.radius*300)
 const pressure=giant?1:u.pressure??(earth?1:retention<2.4?0:buffered?log(.55,2.2,'pressure')*bound27(retention/8,.35,1.5):bound27(log(.03,8,'pressure')*(retention/9)**2,.00001,150))
 const albedo=u.albedo??(earth?.3:giant?log(.13,.56,'reflect'):buffered?.15+rand('reflect')()*.21:cold||flux<.45?.38+rand('reflect')()*.4:pressure>6?.38+rand('reflect')()*.37:.07+rand('reflect')()*.32)
 const eq=278.3*(flux*(1-albedo))**.25
 const heat=giant?kind==='gas'?log(60,150,'heat'):log(25,65,'heat'):log(18,42,'heat')*Math.min(1.5,c.mass**.08)
 const effective=(eq**4+heat**4)**.25
 const mix=giant?'hydrogen':!pressure?'none':u.mix||(earth?'oxygen':cold&&!temperateOrbit?'methane':eq>315||pressure>5?'carbon':eq>234&&water>5&&c.age>1.8&&life()<.48?'oxygen':'nitrogen')
 // Fractions in parts per million, dry carrier gas is the remainder.
 const gases={}
 if(giant){
  gases.He=kind==='gas'?130000:170000
  gases.CH4=eq>900?100:kind==='gas'?2400:22500
  gases.H2O=Math.round(Math.min(50000,water*10000)*bound27((eq-130)/200,.0001,1))
  gases.H2=1000000-gases.He-gases.CH4-gases.H2O
 }else if(pressure){
  gases.CO2=mix==='carbon'?950000:mix==='oxygen'?420:mix==='methane'?120:Math.round(log(300,50000,'carbon'))
  gases.CH4=mix==='methane'?45000:mix==='oxygen'?2:Math.round(log(2,500,'methane'))
  if(mix==='oxygen')gases.O2=209500
  gases.Ar=mix==='carbon'?15000:9300
  gases.H2O=Math.round(Math.min(mix==='carbon'?26000:160000,water*1e5,10000*Math.exp((eq-255)/15)/pressure))
  // Cooler, weathering-limited worlds can accumulate more CO₂. Keep
  // stellar flux, available air, water vapour and manual presets decisive.
  if(buffered&&!u.mix&&mix!=='carbon'){
   const target=.00042*Math.max(.65,(269-eq)/10)**3*log(.45,2.2,'weathering')
   gases.CO2=Math.round(1e6*Math.min(.45,target/pressure))
  }
  if(u.co2!=null)gases.CO2=u.co2
  if(u.ch4!=null)gases.CH4=u.ch4
  gases.N2=1000000-Object.values(gases).reduce((a,b)=>a+b,0)
  if(gases.N2<0)throw Error('Gas fractions exceed 100%. Reduce CO₂ or methane, or change the atmosphere preset.')
 }
 const partial=k=>pressure*(gases[k]||0)/1e6
 // Grey-atmosphere approximation, calibrated near Earth. High opacity saturates.
 const tau=giant?.65+Math.min(1,partial('CH4')*12):Math.min(180,
  .18*(partial('CO2')/.00042)**.42+.55*(partial('H2O')/.01)**.42+
  .018*(partial('CH4')/.000002)**.36+.08*pressure**.65)
 const modelMean=effective*(1+.75*tau)**.25,mean=u.meanC==null?modelMean:u.meanC+273.15
 const damp=1/(1+pressure*.65+(giant?5:Math.min(2,water/4500)))
 const season=c.fixed?0:mean*.27*Math.abs(Math.sin(tilt*Math.PI/180))*damp
 const swing=dist=>mean*((a/dist)**.5-1)*damp
 const lo=mean+swing(a*(1+e))-season,hi=mean+swing(a*(1-e))+season
 const boil=pressure>=220.64?647:1/(1/373.15-Math.log(Math.max(.001,pressure)/1.01325)/5100)
 const bulkLiquid=!giant&&water>.001&&pressure>=.00612&&mean>=273.15&&mean<boil
 const basinCover=!giant&&water>.001&&(bulkLiquid||mean<273.15)?1-Math.exp(-water/2200):0
 const cover=basinCover*(modern?openWaterFraction(mean,pressure,boil,tilt,flux,albedo):Number(bulkLiquid))
 const liquid=cover>0
 const phase=giant?'Deep atmospheric inventory':water<=.001?'Trace or absent':mean<273.15?(liquid?'Regional open water and ice':'Ice and frost'):liquid?'Liquid at mean conditions':mean>=647&&pressure>220?'Supercritical':'Vapour or escaping'
 const field=u.field??(earth?45:mag()<.23&&!giant?0:bound27((giant?180:38)*Math.sqrt(c.mass**.4*24/rotation)*Math.exp(-c.age/13)*(.18+mag()*2),0,4000))
 const radiation=(.35+activity*flux*.65)/(1+field/90)/(1+65*pressure/gravity)
 const risk=radiation<.02?'Low':radiation<.15?'Moderate':radiation<1?'High':'Extreme'
 const active=(c.mass**.45*Math.exp(-c.age/6)*(.65+geo()))>.24
 const crust=giant?kind==='gas'?'Hydrogen envelope · dense fluid interior':'Volatile mantle · rocky core':mean>1550?'Magma surface':cold?'Ice shell over rock':active&&water>20?'Mobile plates and uplift':active?'Volcanic stagnant lid':'Old, cratered lithosphere'
 const subsurface=!giant&&!liquid&&water>100&&mean<273&&active
 const ecology=biosphere(rand,{age:c.age,earth,giant,liquid,subsurface,mean,lo,hi,radiation,water,pressure,oxygen:mix==='oxygen',metal,active,mode:u.life})
 const minerals=giant?'Hydrogen, helium and volatile compounds':(geo()<metal/(1+metal)?'Iron, nickel and sulfides':'Silicates and basalt')+(cold?' · volatile ices':'')
 const sites=giant?['Atmospheric research station','Floating habitat']:mean>700?['Robotic research station']:liquid?['City','Biodome','Research station','Mine']:['Research station','Mine','Biodome']
 const ruin=rand('ruins')
 const artifact=embedded&&c.relics?(u.artifact==='yes'||u.artifact!=='no'&&ruin()<.2?pick(ruin,giant?['Balloon probe','Weather recorder']:['Survey marker','Abandoned instrument','Unidentified metal fragments']):'No traces detected'):''
 const sections=[
 ['Orbit and energy',{'Stellar mass':n(c.m)+' M☉','Age and metallicity':n(c.age)+' Gyr · '+n(c.metal)+' dex'+(c.estimated?' (estimated)':''),'Stellar orbit':n(a)+' AU · e '+n(e),'Mean incident flux':n(flux)+' S⊕ · '+n(flux*1361)+' W/m²','Energy absorbed':n(flux*1361*(1-albedo)/4)+' W/m²','Formation':c.formation}],
 ['Climate and seasons',{'Bond albedo':n(albedo),'Equilibrium':temp(eq),'Internal heat equivalent':temp(heat),'Greenhouse warming':'+'+n(modelMean-effective)+' K · +'+n((modelMean-effective)*1.8)+' °F',...(u.meanC!=null?{'Calculated mean':temp(modelMean),'Temperature source':'Manual override'}:{}),[giant?'One-bar temperature':'Mean surface']:temp(mean),'Rotation':n(rotation)+' h'+(locked&&u.rotation==null?' · synchronous estimate':''),'Axial tilt':n(tilt)+'°','Stellar year':c.fixed?'Fixed position':n(c.year)+' days','Seasonal range estimate':c.fixed?'No annual cycle':n(lo-273.15)+' to '+n(hi-273.15)+' °C · '+n(fahrenheit(lo))+' to '+n(fahrenheit(hi))+' °F','Tilt contribution':c.fixed?'None':'±'+n(season)+' K · ±'+n(season*1.8)+' °F'}],
 ['Atmosphere and water',{[giant?'Reference pressure':'Surface pressure']:n(pressure)+' bar',...Object.fromEntries(Object.entries(gases).filter(([,v])=>v).map(([k,v])=>[k,v<1000?v+' ppm':pct(v/10000)])),[giant?'Deep water by mass':'Water equivalent depth']:giant?pct(water):n(water)+' m','Water state':phase,...(!giant?{'Water and ice basins':pct(100*basinCover),...(modern?{'Estimated open water':pct(100*cover)}:{})}:{})}],
 ['Interior and shielding',{'Radius':n(c.radius)+' km'+(c.unknown?' · estimated inputs':''),'Gravity':n(gravity)+' g','Escape speed':n(escape)+' km/s','Structure':crust,'Materials':minerals,...(giant?{'Atmospheric dynamics':rotation<18?'Strong zonal jets and banding':'Broad circulation cells'}:{'Geologic activity':mean>1550?'Extensive melting':active?cold?'Cryovolcanism and fracturing':'Volcanism and faulting':'Impact weathering and slow erosion','Water reservoirs':subsurface?'Possible ocean beneath ice':liquid?'Surface basins and shallow aquifers':phase}),'Magnetic field':n(field)+' µT',[giant?'One-bar radiation':'Surface radiation']:risk+' · '+n(radiation)+' exposure index'}],
 ['Life and habitation',{...ecology.rows,'Settlement concept':c.settled?pick(life,sites):'Unpopulated system · survey only',...(artifact?{'Survey discoveries · GM':artifact}:{})}]]
 return {albedo,rotation,boil,basinCover,tilt,crust,ice:cold||phase==='Ice and frost',mobile:crust.startsWith('Mobile'),active,
  cover,ecology,kind,giant,mean,flux,gravity,pressure,gases,lo,hi,field,radiation,water,sections,artifact,sites}
}

function bindArchitecture(){
 const hints={
 auto:'Roll a system from stellar mass, disk lifetime and metallicity. Metal-rich disks favor giants.',
 sol:'A loose solar family. Rocky inner worlds, a belt and outer giants vary in number and distance.',
 rocky:'A sparse group of mostly small rocky or icy planets without gas giants.',
 chain:'A tight sequence of neighboring planets with similar masses and orbital spacing.',
 mixed:'Rocky planets, ice worlds and small gas envelopes in a wider range of orbits.',
 outer:'One or more distant giants beyond the inner rocky planets, near or past the disk ice line.',
 migrated:'A giant has moved inward. It may dominate the inner system or cross the habitable zone.',
 scatter:'Giant planets occupy more eccentric orbits after a period of orbital disruption.'}
 const select=$('genStyle')
 select.parentElement.hidden=true
 select.parentElement.insertAdjacentHTML('afterend','<div class="architecture">System architecture<details id="archMenu"><summary></summary>'+
 Object.entries(architectures).map(([k,v])=>'<button type="button" data-pattern="'+k+'" aria-description="'+esc(hints[k])+'">'+v+'</button>').join('')+'</details><div id="archHint"></div></div>')
 const menu=$('archMenu'),hint=$('archHint')
 function current(){
  menu.querySelector('summary').textContent=architectures[select.value]
  hint.textContent=hints[select.value]
  for(let b of menu.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.pattern===select.value))
 }
 for(let b of menu.querySelectorAll('button')){
  b.onmouseenter=b.onfocus=()=>hint.textContent=hints[b.dataset.pattern]
  b.onclick=()=>{select.value=b.dataset.pattern;menu.open=false;select.dispatchEvent(new Event('input',{bubbles:true}));menu.querySelector('summary').focus()}
 }
 menu.onmouseleave=current
 menu.ontoggle=()=>{if(!menu.open)current()}
 select.oninput=current
 current()
}
function planetEntry(o){
 const p=o.planetProfile
 let msg=p?kv(p.giant?'One-bar temperature':'Mean surface',shortTemp(p.mean))+kv(p.giant?'Reference pressure':'Atmosphere',p.pressure+' bar'):''
 if(p?.ecology)msg+=kv('Life',lifeStages[p.ecology.stage])+(p.ecology.compatibility!=null?kv('Biocompatibility',p.ecology.compatibility+'%'):'')+(p.ecology.soil!=null?kv('Soil for Earth plants',p.ecology.soil+'%'):'')
 if(p&&!p.waterModel)msg+='<small>Original climate preserved. Reroll the survey seed to use the new water model.</small>'
 else if(p&&p.context!==JSON.stringify(planetContext(o)))msg+='<small class="gold">System inputs changed. Review the new preview before saving.</small>'
 return '<div class="planetEntry">'+msg+(p?button(p.giant?'Atmospheric atlas':'Surface atlas','globe',o.id):'')+button(p?'Review planet survey':'Planet generator','planetLab',o.id)+'</div>'
}
function planetLab(o){
 if(master||!surfaceHost(o))return
 const c=planetContext(o),prior=o.planetProfile,u=prior?.options||{}
 const choice=(name,key,items)=>select(name,'pl_'+key,[['','Automatic'],...Object.entries(items)],u[key]||'')
 const controls=[['meanC','Mean temp · °C',-273.14,50000],['pressure','Pressure · bar',0,1000],['albedo','Bond albedo',0,.99],['co2','CO₂ · ppm',0,1000000],['ch4','Methane · ppm',0,1000000],['tilt','Axial tilt · °',0,180],['rotation','Rotation · hours',.01,1e9],['field','Field · µT',0,100000],['water','Water depth · m',0,c.radius*300],['deep','Deep water · %',0,100]]
 const body='<div id="planetLab"><section id="plSettings">'+cap(by(o.sys).name+' / '+o.name)+
 '<div class="spread">'+input('Seed','plSeed',prior?.seed||uid().slice(-8),'text','required maxlength="60"')+'<button id="plRoll" type="button">Reroll ↻</button></div>'+
 choice('World type','kind',planetKinds)+choice('Biosphere','life',{none:'Lifeless',any:'Force life · any stage',microbial:'Force microbial life',multi:'Force multicellular life',complex:'Force complex ecosystems',rich:'Force diverse complex ecosystems'})+choice('Atmosphere','mix',{nitrogen:'Nitrogen-rich',oxygen:'Nitrogen and oxygen',carbon:'Carbon dioxide-rich',methane:'Methane and nitrogen'})+
 '<div class="plFields">'+controls.map(([key,name,min,max])=>input(name,'pl_'+key,u[key]??'','number','min="'+min+'" max="'+max+'" step="any" placeholder="Auto"')).join('')+'</div>'+
 (c.relics?choice('Relic survey · GM only','artifact',{yes:'Include a find',no:'None'}):'')+
 '<button id="plReset" type="button">Reset overrides</button><p>Blank fields roll with the seed. Changes here affect the survey only.</p>'+
 '<label><input type="checkbox" id="plPublish" '+((prior?.publish??true)?'checked':'')+'> '+(o.note?'Include survey details in linked note':'Create Obsidian note on push')+'</label></section>'+
 '<section><button type="button" id="glPreview">Preview globe</button><div id="plOutput"></div><details id="plSites"><summary>Add locations to the map</summary><p>Choose sites to create on save. Existing locations stay in place. System population is unchanged.</p><div id="plChoices"></div><label><input type="checkbox" id="plSiteNotes" checked> Create location notes on push</label></details>'+
 '<p>Campaign estimates. The seasonal range illustrates tilt and eccentricity, not local weather. The radiation index compares exposure with an unshielded Earth orbit. It is not a dose.</p></section></div>'
 let result,options,surface=prior?.surface,pendingSites=[]
 dialog('Planet generator · '+o.name,body,()=>{
  preview()
  if(!result)throw Error($('error').textContent)
  if(!field('plSeed'))throw Error('Enter a survey seed.')
  const sites=[...$('plChoices').querySelectorAll('input:checked')].map(x=>x.value)
  const publish=$('plPublish').checked,makeNotes=$('plSiteNotes').checked
  const path=(folder,name,id)=>'Starmap/'+folder+'/'+name.replace(/[\\/:*?"<>|#^[\]]/g,'-')+' '+id.slice(-6)
  const p={...surveyFields212(result,c),...(surface?{surface}:{}),context:JSON.stringify(c),seed:field('plSeed'),options,publish}
  edit(()=>{
   o.planetProfile=p
   P.bodies.push(...pendingSites)
   if(publish&&!o.note)o.note=path('Planets',o.name,o.id)
   for(let kind of sites){
    let id=uid(),name=o.name+' '+kind,sky=result.giant
    P.bodies.push({id,name,type:kind==='Floating habitat'?'Habitat':'Station',surfaceKind:kind,sys:o.sys,parent:o.id,r:0,m:0,a:0,period:0,retro:false,gm:!!o.gm,
     note:makeNotes?path('Locations',name,id):'',...(sky?{description:'Atmospheric platform'}:{})})
   }
  })
 },'Save survey')
 function preview(){
  $('error').textContent=''
  let kind=field('pl_kind')||c.kind,giant=['gas','iceGiant','mini'].includes(kind)
  options={life:field('pl_life'),kind:field('pl_kind'),mix:giant?'':field('pl_mix'),artifact:c.relics?field('pl_artifact'):''}
  for(let key of ['pressure','mix','water','deep','co2','ch4']){
   const el=$('pl_'+key)
   el.parentElement.hidden=el.disabled=key==='deep'?!giant:giant
  }
  for(let [key] of controls){
   const el=$('pl_'+key)
   if(!el.disabled&&el.value!==''&&el.validity.valid)options[key]=Number(el.value)
  }
  $('plSites').hidden=false
  c.waterModel=prior&&prior.seed===field('plSeed')?(prior.waterModel||0):1
  try{result=planetModel(c,field('plSeed'),options)}
  catch(err){result=null;$('plOutput').textContent=err.message;$('error').textContent=err.message;$('plSites').hidden=true;return}
  let p=result
  const stat=(k,v)=>'<div><small>'+esc(k)+'</small><b>'+esc(v)+'</b></div>'
  const open=new Set([...$('plOutput').querySelectorAll('details[open]')].map(x=>x.dataset.section))
  const fresh=!$('plOutput').children.length
  $('plOutput').innerHTML=cap(planetKinds[kind]+(giant?' · Atmospheric reference level':' · Surface survey'))+
   '<div class="plStats">'+stat(giant?'At one bar':'Mean surface',shortTemp(p.mean))+stat('Flux',+p.flux.toPrecision(3)+' S⊕')+stat('Gravity',+p.gravity.toPrecision(3)+' g')+'</div>'+
   (!giant&&c.waterModel?kv('Estimated open water',p.cover&&p.cover<.001?'Under 0.1%':+(100*p.cover).toFixed(1)+'%')+'<small>Latitude estimate. The globe also accounts for coastlines, currents and season.</small>':!c.waterModel?'<small>Original climate preserved. Reroll the seed to update.</small>':'')+
   [4,0,1,2,3].map(i=>{const [title,values]=p.sections[i];return '<details data-section="'+i+'" '+((fresh?i===4||i===1:open.has(String(i))||i===4&&document.activeElement===$('pl_life'))?'open':'')+'><summary>'+title+'</summary>'+Object.entries(values).map(([k,v])=>kv(k,v)).join('')+(i===4?'<small>Soil rates the substrate under controlled conditions. Nutrient extraction is separate from eating native food directly.</small>':'')+'</details>'}).join('')
  const existing=worlds(o.sys).filter(x=>x.parent===o.id).concat(pendingSites),chosen=new Set([...$('plChoices').querySelectorAll('input:checked')].map(x=>x.value))
  $('plChoices').innerHTML=p.sites.map(k=>{
   let exists=existing.some(x=>x.name===o.name+' '+k)
   return '<label><input type="checkbox" value="'+k+'" '+(exists?'disabled':chosen.has(k)?'checked':'')+'> '+k+(exists?' · existing':'')+'</label>'
  }).join('')
 }
if(!embedded){$('plPublish').parentElement.hidden=true;$('plPublish').checked=false;$('plSiteNotes').parentElement.hidden=true;$('plSiteNotes').checked=false}on('glPreview',()=>{
  preview()
  if(!result||!field('plSeed')||!$('form').reportValidity())return
  globeLab(o,surfaceInputs(result,c),field('plSeed'),surface,(cfg,updated,added)=>{
   pendingSites=added
   for(let key of ['water','deep','meanC'])$('pl_'+key).value=updated[key]??''
   preview()
   surface=cfg;$('glPreview').textContent='Review globe · save survey to keep'
  },true,c,options,pendingSites)
 })
 $('plSettings').oninput=preview
 on('plRoll',()=>{$('plSeed').value=uid().slice(-8);preview()})
 on('plReset',()=>{for(let el of $('plSettings').querySelectorAll('[id^="pl_"]'))el.value='';preview()})
 preview()
}

// Pure spherical raster generator. Runs in a local worker with no chart access.
function surfaceRaster(s,c,w=1536){
 const h=w/2,N=w*h,pi=Math.PI,tau=2*pi,random=surveyRng('surface/'+c.seed)
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t
 const grid=()=>new Float32Array(N),bytes=()=>new Uint8Array(N)
 const height=grid(),temperature=grid(),rain=grid(),plate=bytes(),biome=bytes(),shade=bytes(),stress=grid(),detail=grid()
 const table=Float32Array.from({length:65536},()=>random()*2-1)
 function noise(x,y,z){
  let i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),m=i+j*157+k*10657
  x-=i;y-=j;z-=k;x*=x*(3-2*x);y*=y*(3-2*y);z*=z*(3-2*z)
  let a=m+10657
  return mix(mix(mix(table[m&65535],table[m+1&65535],x),mix(table[m+157&65535],table[m+158&65535],x),y),
   mix(mix(table[a&65535],table[a+1&65535],x),mix(table[a+157&65535],table[a+158&65535],x),y),z)
 }
 function fractal(x,y,z,k,n){
  let f=0,b=1
  for(let j=0;j<n;j++){f+=noise(x*k+31*j,y*k-53*j,z*k+11*j)*b;k*=2.07;b*=.55}
  return f
 }
 const axis=()=>{let a=random()*tau,b=2*random()-1,r=Math.sqrt(1-b*b);return [r*Math.cos(a),b,r*Math.sin(a)]}
 const giant=s.giant,ice=s.ice,drift=s.mobile?1:s.active?.33:.08
 const plates=[]
 for(let j=0;j<c.plates;j++){
  // Euler rotation of crust about each plate's own pole.
  const [a,b,d]=axis(),speed=(.0018+.006*random())*drift,t=speed*c.years
  const A=Math.cos(t),B=1-A,C=Math.sin(t)
  const M=[A+B*a*a,B*a*b-C*d,B*a*d+C*b,B*b*a+C*d,A+B*b*b,B*b*d-C*a,B*d*a-C*b,B*d*b+C*a,A+B*d*d]
  let [x,y,z]=axis()
  plates.push({x:M[0]*x+M[1]*y+M[2]*z,y:M[3]*x+M[4]*y+M[5]*z,z:M[6]*x+M[7]*y+M[8]*z,
   a:a*speed,b:b*speed,d:d*speed,M,base:random()-.5})
 }
 const sin=Float64Array.from({length:w},(_,i)=>Math.sin(tau*((i+.5)/w-.5)))
 const cos=Float64Array.from({length:w},(_,i)=>Math.cos(tau*((i+.5)/w-.5)))
 let hist=new Float64Array(32768),area=0
 const bins=v=>clamp(Math.floor((v+4)*4096),0,32767)
 const craters=Array.from({length:s.active||giant?0:90},()=>({axis:axis(),r:.01+.12*random()**4}))
 for(let j=0;j<h;j++){
  const lat=pi*(.5-(j+.5)/h),y=Math.sin(lat),r=Math.cos(lat)
  const visible=craters.filter(o=>Math.abs(y-o.axis[1])<1.3*o.r)
  for(let i=0;i<w;i++){
   let l=j*w+i,x=r*sin[i],z=r*cos[i]
   let f=fractal(x,y,z,13,5)
   detail[l]=f
   if(giant){
    let dy=y+.27,dx=x-.25,q=(dx*dx*12+dy*dy*65)
    let band=y+.024*f+.04*noise(x*4,y*8,z*4)
    height[l]=q<1&&z>0?1.15+.23*Math.sin(24*q)+f*.16:.5*Math.sin(44*band)+.18*Math.sin(108*band)+.25*f
    continue
   }
   let u=x+.085*fractal(x+8,y,z,4,4),v=y+.085*fractal(x,y+11,z,4,4),t=z+.085*fractal(x,y,z+7,4,4)
   let first=-5,second=-5,p=0,b=0
   for(let k=0;k<plates.length;k++){
    const o=plates[k],d=o.x*u+o.y*v+o.z*t
    if(d>first){second=first;b=p;first=d;p=k}else if(d>second){second=d;b=k}
   }
   const a=plates[p],o=plates[b],M=a.M
   const dx=o.x-a.x,dy=o.y-a.y,dz=o.z-a.z,len=Math.sqrt(dx*dx+dy*dy+dz*dz)||1
   const border=(first-second)/len
   // Relative normal velocity of neighboring plates distinguishes collision from rifting.
   const da=a.a-o.a,db=a.b-o.b,dc=a.d-o.d
   const conv=clamp(((db*z-dc*y)*dx+(dc*x-da*z)*dy+(da*y-db*x)*dz)*135/len,-1,1)
   const edge=Math.exp(-border*19),fold=conv*edge
   plate[l]=p;stress[l]=fold
   // Trace each crust sample back to its starting position using the transpose.
   const X=M[0]*u+M[3]*v+M[6]*t,Y=M[1]*u+M[4]*v+M[7]*t,Z=M[2]*u+M[5]*v+M[8]*t
   let base=fractal(X,Y,Z,1.75,5)+.38*a.base
   if(border<.11){
    const R=o.M,other=fractal(R[0]*u+R[3]*v+R[6]*t,R[1]*u+R[4]*v+R[7]*t,R[2]*u+R[5]*v+R[8]*t,1.75,5)+.38*o.base
    base=mix(base,other,.5*(1-border/.11)**2)
   }
   const ridge=1-Math.abs(noise(47*x,47*y,47*z))
   let relief=base+.2*f+.065*fractal(x,y,z,70,3)+fold*(1.12+ridge*.85)+(.1+.18*s.active)*ridge*edge
   for(let crater of visible){
    const a=crater.axis,d=2*(1-x*a[0]-y*a[1]-z*a[2])/(crater.r**2)
    if(d<1.5)relief+=.32*Math.exp(-((d-1)**2)*24)-.4*Math.max(0,1-d)
   }
   height[l]=relief;area+=r;hist[bins(relief)]+=r
  }
 }
 // Integrate spherical area, rather than counting equirectangular pixels.
 let level=0
 if(!giant){
  let sum=0,k=0
  while(k<hist.length-1&&(sum+hist[k])<s.cover*area)sum+=hist[k++]
  level=s.cover<=0?-Infinity:s.cover>=1?Infinity:(k+.5)/4096-4
 }
 const scale=clamp(1/Math.sqrt(s.gravity||1),.38,1.6)*Math.min(1,s.radius/1200)*(s.active?1:.58)
 let submerged=0,total=0,mean=0
 for(let j=0;j<h;j++){
  const lat=pi*(.5-(j+.5)/h),y=Math.sin(lat),r=Math.cos(lat)
  // Daily mean incident energy, averaged over orbital longitudes for the annual layer.
  const tilt=s.tilt*pi/180
  let sun=0
  for(let k=0;giant&&k<24;k++){
   const decl=Math.asin(Math.sin(tilt)*Math.sin(tau*k/24))
   const H=Math.acos(clamp(-Math.tan(lat)*Math.tan(decl),-1,1))
   sun+=(H*y*Math.sin(decl)+r*Math.cos(decl)*Math.sin(H))/pi/24
  }
  const latTemp=giant?(sun-.25)*Math.min(240,s.mean*.9)*.32/(1+.36*s.pressure+.15*s.cover):0
  for(let a=0;a<w;a++){
   const l=j*w+a
   let raw=height[l]
   if(!giant){
    height[l]=s.cover<=0?Math.max(0,(raw+2)*1200*scale):s.cover>=1?-Math.max(1,s.water-raw*1600*scale):
     (raw-level)*(raw<level?3700:2450)*scale
    if(height[l]<0)submerged+=r
   }
   const lapse=giant?0:clamp(s.pressure*3)*clamp(5.8*s.gravity,1,10)*Math.max(0,height[l])/1000
   let t=latTemp-lapse+detail[l]*2.5+(giant?raw*4:0)
   temperature[l]=t;mean+=t*r;total+=r
  }
  // Carry ocean moisture inland from both directions. Blend winds around the
  // subtropical and polar fronts so a one-pixel island cannot seed a whole stripe.
  if(!giant&&s.pressure>0&&s.water>0){
   const east=clamp(.5-1.6*Math.cos(6*lat))
   for(const direction of [-1,1]){
    const weight=direction===1?east:1-east
    let vapor=0
    for(let k=0;k<2*w;k++){
     const i=direction===1?k%w:w-1-k%w,l=j*w+i
     const rise=height[l]-height[j*w+(i-direction+w)%w]
     if(height[l]<0)vapor+=.18*(1-vapor)
     else vapor*=Math.exp(-12/w-Math.max(0,rise)/7000)
     if(k>=w)rain[l]+=weight*(vapor+.3*clamp(rise/900)*vapor)
    }
   }
  }
 }
 const blur=grid()
 for(let pass=0;pass<3&&!giant;pass++){
  const step=1<<pass
  for(let l=0;l<N;l++){
   const i=l%w,left=l+(i<step?w:0)-step,right=l+(i>=w-step?-w:0)+step
   blur[l]=.5*rain[l]+.25*(rain[left]+rain[right])
  }
  for(let l=0;l<N;l++){
   rain[l]=.5*blur[l]+.25*(blur[l>=step*w?l-step*w:l]+blur[l<N-step*w?l+step*w:l])
  }
 }
 for(let j=0;j<h&&!giant;j++){
  const belt=.32+.44*Math.cos(6*pi*(.5-(j+.5)/h))
  for(let i=0;i<w;i++){
   const l=j*w+i
   rain[l]=clamp((.12+.68*rain[l]+.45*belt+.145*detail[l])*clamp(s.pressure*4)*clamp(s.water/50))
  }
 }
 // Regional energy balance. Solve land and ocean separately in each cell,
 // sharing heat through air and moving water only between connected basins.
 function solveClimate(){
  const W=64,H=32,L=W*H,M=24,buf=()=>new Float32Array(2*L)
  const sea=buf(),count=buf(),cloud=buf(),annual=buf(),peak=buf(),frames=new Float32Array(M*2*L)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const k=j*w+i,n=Math.floor(j*H/h)*W+Math.floor(i*W/w)
   count[n]++;sea[n]+=height[k]<0;cloud[n]+=rain[k]
  }
  const p=s.pressure,air=clamp(p*3),tilt=s.tilt*pi/180
  const year=s.year>0&&Number.isFinite(s.year)?s.year:365.25
  const circulation=clamp(Math.sqrt((s.rotation||24)/24*6371/s.radius),.42,2.2)
  const transport=air*circulation*(1+.15*Math.log1p(p)+.25*(s.hydrogen||0))
  const solar=Math.min(s.mean*1.42,Math.sqrt(s.flux??1)*430*(1-(s.albedo??.3))/.7)
  const response=solar/(1+.17*p+.21*transport)
  const wetAir=air*clamp(s.water/100),ecc=s.fixed?0:s.ecc||0
  const forcing=new Float32Array(M*H),sunMean=new Float32Array(H)
  for(let m=0;m<M;m++){
   const phase=m/M,angle=tau*(phase-(s.seasonStart||0))
   const anomaly=tau*(s.orbitStart||0)+(s.retro?-angle:angle)
   let E=anomaly
   for(let a=0;a<14&&ecc;a++){
    const correction=clamp((E-ecc*Math.sin(E)-anomaly)/(1-ecc*Math.cos(E)),-1,1)
    E-=correction
    if(Math.abs(correction)<1e-10)break
   }
   const distance=1-ecc*Math.cos(E)
   const power=Math.min(6,Math.sqrt(1-ecc*ecc)/(distance*distance))
   const trueAngle=Math.atan2(Math.sqrt(1-ecc*ecc)*Math.sin(E),Math.cos(E)-ecc)
   const dec=Math.asin(Math.sin(tilt)*Math.sin(tau*phase+(s.retro?-1:1)*(trueAngle-anomaly)))
   for(let j=0;j<H;j++){
    const lat=pi*(.5-(j+.5)/H),half=Math.acos(clamp(-Math.tan(lat)*Math.tan(dec),-1,1))
    const insolation=power*(half*Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.sin(half))/pi
    forcing[m*H+j]=insolation;sunMean[j]+=insolation/M
   }
  }
  for(let n=0;n<L;n++){
   sea[n]/=count[n]||1;cloud[n]/=count[n]||1
  }
  let prev=buf(),next=buf()
  // Values are temperature departures from the survey mean. Start with
  // annual equilibrium, then integrate five orbits with implicit cooling.
  const airTemp=k=>mix(prev[k],prev[k+L],sea[k])
  const limb=Array.from({length:W},(_,i)=>Math.sin(tau*i/W*3))
  for(let step=-24;step<5*M;step++){
   const m=(step+M)%M,record=step>=4*M
   for(let j=0;j<H;j++){
    const lat=pi*(.5-(j+.5)/H),wind=Math.cos(6*lat)>0?1:-1
    const light=step<0?sunMean[j]:forcing[m*H+j]
    for(let i=0;i<W;i++){
     const n=j*W+i,north=j?n-W:n,south=j<H-1?n+W:n
     const west=j*W+(i+W-1)%W,east=j*W+(i+1)%W
     const upwind=wind>0?east:west
     const coast=(sea[north]+sea[south]+sea[west]+sea[east])/4
     const clouds=wetAir*clamp(.12+.62*cloud[n]+.15*sea[n])
     const surround=(airTemp(north)+airTemp(south)+airTemp(n)+airTemp(upwind))/4
     for(let ocean=0;ocean<2;ocean++){
      const k=n+ocean*L,old=prev[k]
      const frozen=wetAir*clamp((276-s.mean-old)/14)*(ocean?1:clamp(cloud[n]*3))
      const reflected=clamp(1+.14*(.45-clouds)-.32*frozen,.4,1.1)
      const heating=response*(light*reflected-.25+.03*clouds)
      const cooling=1+.25*clouds
      // Opposing limbs of ocean gyres carry warm water poleward and
      // cold water equatorward. Land interrupts the meridional flow.
      const poleward=limb[i]+sea[east]-sea[west]>0
      const upstream=poleward===(lat>0)?south:north
      const current=ocean?2.8*sea[upstream]*(1-frozen)*air:0
      const exchange=transport*(2.4+.8*coast)
      const inertia=step<0?0:(9+9*p+(ocean?145:28*coast*air))*M/year
      const value=(heating+exchange*surround+current*prev[upstream+L]+inertia*old)/(cooling+exchange+current+inertia)
      next[k]=clamp(value,-s.mean*.85,s.mean*1.5)
      if(record){frames[m*2*L+k]=next[k];annual[k]+=next[k]/M}
     }
    }
   }
   const temp=prev;prev=next;next=temp
  }
  for(let k=0;k<frames.length;k++){
   const n=k%(2*L)
   frames[k]=s.fixed?0:frames[k]-annual[n]
   peak[n]=Math.max(peak[n],frames[k])
  }
  return {W,H,M,frames,annual,peak}
 }
 const climate=giant?null:solveClimate()
 const season=grid()
 if(climate){
  const {W,H,annual,peak}=climate
  mean=0
  for(let j=0;j<h;j++){
   const y=clamp((j+.5)*H/h-.5,0,H-1),b=Math.floor(y),v=y-b,weight=Math.sin(pi*(j+.5)/h)
   for(let i=0;i<w;i++){
    const k=j*w+i,x=(i+.5)*W/w-.5,a=Math.floor(x),u=x-a
    const left=(a+W)%W,right=(a+1)%W,row=b*W+(height[k]<0?W*H:0),below=row+(b<H-1?W:0)
    const sample=f=>mix(mix(f[row+left],f[row+right],u),mix(f[below+left],f[below+right],u),v)
    temperature[k]+=sample(annual)
    season[k]=sample(peak)
    mean+=temperature[k]*weight
   }
  }
 }
 let max=-Infinity,min=Infinity,openSea=0,frozenSea=0,evaporated=0
 const river=bytes(),runoff=grid()
 const boil=s.boil??373.15,wet=!giant&&s.water>.001&&s.pressure>=.00612
 for(let j=0;j<h;j++){
  const lat=pi*(.5-(j+.5)/h),weight=Math.cos(lat)
  for(let i=0;i<w;i++){
   const l=j*w+i,alt=height[l],t=temperature[l]=Math.max(1,s.mean+temperature[l]-mean/total)
   max=Math.max(max,t);min=Math.min(min,t)
   const ocean=alt<0&&!giant
   const slope=height[l+(i?-1:w-1)]-height[l+(i===w-1?1-w:1)]+height[l<w?l:l-w]-height[l>=N-w?l:l+w]
   shade[l]=clamp(133+(giant?0:slope*(ocean?.016:.075))+detail[l]*15,48,215)
   if(giant){biome[l]=alt>1?15:14;continue}
   // Land heats and cools faster than water. Seasonal melt also feeds the rivers.
   const amplitude=season[l]
   const frozen=t<271.3||s.pressure<.00612
   if(ocean){
    if(s.waterModel&&t>=boil&&!frozen){evaporated+=weight;biome[l]=21;continue}
    if(frozen)frozenSea+=weight
    else openSea+=weight
    biome[l]=frozen?16:alt> -650?2:1
    continue
   }
   const summer=t+amplitude,arid=rain[l]<clamp(.21+(t-286)*.004,.12,.35)
   if(wet&&summer>270&&t<boil){
    const melt=clamp((summer-270)/9),loss=clamp((t-273)/70,0,.8)
    runoff[l]=weight*melt*rain[l]**1.45*(1-loss)
   }
   biome[l]=t>1500?13:s.pressure<.00612?5:
    wet&&summer<270&&(ice||rain[l]>.16||t<240)?3:
    arid||t>=boil?(t<291.15?17:7):
    alt>3200*scale&&s.cover>0?4:
    t<276?6:!s.green?9:
    rain[l]<.41?(t>294?18:8):
    t<285?10:t>296&&rain[l]>.63?12:t>293?19:11
  }
 }
 // Priority flood from the coast. Each newly reached cell drains to an
 // earlier one, including over flats and the longitude seam.
 if(wet&&submerged>0&&submerged<total&&max>269){
  const next=new Int32Array(N).fill(-1),order=new Int32Array(N),heap=new Int32Array(N),spill=height.slice()
  let used=0,count=0
  function push(k){
   let i=used++
   while(i){
    const p=(i-1)>>1
    if(spill[heap[p]]<=spill[k])break
    heap[i]=heap[p];i=p
   }
   heap[i]=k
  }
  function pop(){
   const out=heap[0],k=heap[--used]
   let i=0
   while(2*i+1<used){
    let p=2*i+1
    if(p+1<used&&spill[heap[p+1]]<spill[heap[p]])p++
    if(spill[k]<=spill[heap[p]])break
    heap[i]=heap[p];i=p
   }
   heap[i]=k;return out
  }
  for(let k=0;k<N;k++){
   if(height[k]>=0)continue
   const i=k%w
   if(height[k+(i?-1:w-1)]>=0||height[k+(i===w-1?1-w:1)]>=0||height[k-w]>=0||height[k+w]>=0)push(k)
  }
  while(used){
   const k=pop(),x=k%w
   if(height[k]>=0)order[count++]=k
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    if(!dy&&!dx)continue
    const q=k+dy*w+dx+(x+dx<0?w:x+dx>=w?-w:0)
    if(q<0||q>=N||height[q]<0||next[q]!==-1)continue
    next[q]=k
    spill[q]=Math.max(height[q],spill[k]+(dx&&dy?.014:.01))
    push(q)
   }
  }
  const threshold=Math.max(2,36*(w/1280)**2)
  for(let j=count-1;j>=0;j--){
   const k=order[j],q=next[k]
   runoff[q]+=runoff[k]
   if(runoff[k]<threshold||temperature[k]>=boil)continue
   river[k]=clamp(1+Math.floor(Math.log2(runoff[k]/threshold)),1,8)
   if(biome[k]===7||biome[k]===17)biome[k]=20
  }
 }
 return {w,h,height,temperature,shade,plate,stress,biome,river,rain,season,climate,openSea:openSea/total,evaporated:evaporated/total,frozenSea:frozenSea/total,cover:submerged/total,min,max}
}

// Interpolate the same regional climate for globe pixels and forecast samples.
function climateAt216(base,k,phase){
 const {W,H,M,frames}=base.climate
 const y=Math.max(0,Math.min(H-1,(Math.floor(k/base.w)+.5)*H/base.h-.5)),b=Math.floor(y),v=y-b
 const x=(k%base.w+.5)*W/base.w-.5,a=Math.floor(x),u=x-a
 const left=(a+W)%W,right=(a+1)%W,row=b*W+(base.height[k]<0?W*H:0),below=row+(b<H-1?W:0)
 const m=phase*M,t=Math.floor(m),f=m-t
 function frame(j){
  const offset=(j%M)*2*W*H,r=offset+row,d=offset+below
  return (1-v)*((1-u)*frames[r+left]+u*frames[r+right])+v*((1-u)*frames[d+left]+u*frames[d+right])
 }
 return frame(t)*(1-f)+frame(t+1)*f
}
function orbitalPhase216(s,cycle,inverse=false){
 const e=s.ecc||0
 if(!e||s.fixed)return cycle
 const tau=2*Math.PI,start=s.seasonStart||0,sign=s.retro?-1:1
 const angle=tau*((s.orbitStart||0)+sign*(cycle-start))
 let E=angle
 if(inverse)E=Math.atan2(Math.sqrt(1-e*e)*Math.sin(angle),e+Math.cos(angle))
 else for(let i=0;i<14;i++){
  const correction=Math.max(-1,Math.min(1,(E-e*Math.sin(E)-angle)/(1-e*Math.cos(E))))
  E-=correction
  if(Math.abs(correction)<1e-10)break
 }
 const converted=inverse?E-e*Math.sin(E):Math.atan2(Math.sqrt(1-e*e)*Math.sin(E),Math.cos(E)-e)
 const c=cycle+sign*(converted-angle)/tau
 return c-Math.floor(c)
}
// The epoch determines orbital phase independently of terrain and survey rerolls.
function solar214(s,t){
 const tau=2*Math.PI
 const yr=s.fixed||!Number.isFinite(s.year)||s.year<=0?0:1/(24*s.year)
 const rate=(s.tilt>90?-1:1)/s.rotation-yr
 const locked=Math.abs(rate)<1e-10
 const cycle=yr?(t*yr+(s.seasonStart||0))%1:0
 const timePhase=cycle<0?cycle+1:cycle,phase=orbitalPhase216(s,timePhase),wave=Math.sin(phase*tau)
 const decl=Math.asin(Math.sin(s.tilt*Math.PI/180)*wave)
 const noon=(.5-(locked?0:rate*t%1))*tau
 return {timePhase,yr,rate,locked,solar:locked?Infinity:1/Math.abs(rate),phase,wave,decl,noon}
}
function light214(star,lon,lat){
 const half=Math.acos(Math.max(-1,Math.min(1,-Math.tan(lat)*Math.tan(star.decl))))/(2*Math.PI)
 const elevation=Math.sin(lat)*Math.sin(star.decl)+Math.cos(lat)*Math.cos(star.decl)*Math.cos(lon-star.noon)
 return {timePhase:star.timePhase,half,elevation,wave:star.wave}
}
function localSeason214(s,star,lat){
 if(!star.yr||Math.abs(Math.sin(s.tilt*Math.PI/180))<1e-6)return 'No axial seasons'
 const index=(Math.floor(4*star.phase+1e-9)+(lat<0?2:0))%4
 return ['Spring','Summer','Autumn','Winter'][index]+(lat<0?' · South':' · North')
}
// Campaign dates advance in 24-hour steps. Spin and solar day are separate.
function forecast213(s,data,k,lon,lat,hour,seed){
 const tau=Math.PI*2,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
 const {rate,locked,solar}=solar214(s,hour)
 const air=s.pressure>=.0001,sea=!s.giant&&data.height[k]<0
 const wet=s.pressure>=.00612&&s.water>.001&&!s.giant
 const humidity=s.giant?.45:clamp(data.rain[k]+(sea?.25:data.river[k]?.16:0))
 const mean=data.temperature[k]
 const light=t=>light214(solar214(s,t),lon,lat)
 const now=light(hour),day=now.elevation>0
 const daytime=locked?null:now.half*2*solar
 let transition=''
 if(!locked&&now.half>0&&now.half<.5){
  const phase=(rate*hour+lon/tau-.5)*Math.sign(rate)
  const until=((day?now.half:-now.half)-phase)%1
  transition=(day?'Sunset':'Sunrise')+' in '+duration213(((until+1)%1)*solar)
 }
 const sun=locked?(day?'Sunlit face':'Dark face'):now.half===0?'Polar night':now.half===.5?'Polar day':day?'Daylight':'Night'
 const first=Math.floor(hour/24)
 const rows=[]
 // Overlapping regional fronts vary smoothly with longitude and persist across days.
 const pattern=surveyRng('sky/'+seed)
 const offset=tau*pattern(),direction=Math.cos(6*lat)>0?1:-1
 for(let d=first;d<first+7;d++){
  const rand=surveyRng('weather/'+seed+'/'+d+'/'+Math.round(lat*15)+'/'+Math.round(Math.sin(lon)*10)+"/"+Math.round(Math.cos(lon)*10))
  const front=Math.sin(4*lon+offset+d*.92*direction+lat*5)*.6+Math.cos(lon*7+lat*9-d*.53+offset)*.4
  const cloud=clamp(.62*humidity+.38*front+.46*rand()-.08)
  const gust=clamp(.25+.48*Math.abs(front)+.4*rand()-.1)
  const wind=air?Math.round(gust**2*(s.giant?490:86)*clamp(Math.sqrt(24/s.rotation),.5,2)):0
  const weatherShift=air?(front*5+(rand()-.5)*4)*(sea?.55:1):0
  const span=Math.min(110,mean*.29)*(1-.45*cloud)/(1+(5+11*humidity)*s.pressure+(sea?7:0)+(s.giant?9:0))
  let low=Infinity,high=0
  const steps=clamp(Math.ceil(576/solar),24,288)
  for(let i=0;i<=steps;i++){
   const sun=light(24*d+24*i/steps)
   const daily=span*sun.elevation
   const seasonal=data.climate?climateAt216(data,k,sun.timePhase):data.season[k]*sun.wave*Math.sign(lat)
   const value=Math.max(1,mean+seasonal+daily+weatherShift)
   low=Math.min(low,value);high=Math.max(high,value)
  }
  const middle=(low+high)/2
  const precip=wet&&middle<s.boil&&middle>195&&cloud>.61
  const condition=!air?'Airless':s.giant?wind>200?'Vortex':cloud>.6?'Storm bands':'Cloud bands':
   precip?middle<273.15?wind>38?'Blizzard':'Snow':wind>36?'Thunderstorms':cloud>.82?'Heavy rain':'Showers':
   !sea&&humidity<.2&&wind>36?'Blowing dust':cloud>.52?'Overcast':wind>42?'Gales':cloud>.29?'Partly cloudy':'Clear'
  rows.push({day:d,condition,low,high,wind})
 }
 return {rows,sun,transition,daytime,solar,locked,air,humidity}
}
function duration213(hours){
 const minutes=Math.round(hours*60)
 return Math.floor(minutes/60)+'h '+String(minutes%60).padStart(2,'0')+'m'
}
function forecastPanel213(f){
 const temp=(l,h,unit)=>[l,h].map(k=>Math.round(unit==='C'?k-273.15:fahrenheit(k))).join(' / ')+' °'+unit
 const head=f.locked?"":kv("Solar day",duration213(f.solar))
 return head+
 '<table><thead><tr><th>Date</th><th>Weather</th><th>Low … high</th><th>km/h</th></tr></thead><tbody>'+
 f.rows.map(r=>'<tr><td>'+stamp(24*r.day).slice(5,10).replace('-','/')+'</td><td>'+r.condition+'</td><td>'+temp(r.low,r.high,'C')+'<br>'+temp(r.low,r.high,'F')+'</td><td>'+(f.air?r.wind:'—')+'</td></tr>').join('')+
 '</tbody></table><small>Seven campaign dates from '+stamp(f.rows[0].day*24).slice(0,10)+' · 24 h each. Wind in km/h. Approximate local solar times.</small>'
}

// A unit sphere gives stable lengths and great-circle samples, including antipodes.
function surfaceArc214(a,b){
 const xyz=([lon,lat])=>[Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)]
 const u=xyz(a),v=xyz(b),dot=u.reduce((n,x,i)=>n+x*v[i],0)
 const diff=v.map((x,i)=>x-dot*u[i]),len=Math.hypot(...diff)
 const angle=Math.atan2(len,dot)
 const side=len>1e-12?diff.map(x=>x/len):[-Math.sin(a[0]),Math.cos(a[0]),0]
 function at(f){
  if(f===0)return a
  if(f===1)return b
  const c=Math.cos(f*angle),s=Math.sin(f*angle)
  const [x,y,z]=u.map((x,i)=>x*c+side[i]*s)
  return [Math.atan2(y,x),Math.atan2(z,Math.hypot(x,y))]
 }
 return {angle,at}
}
function drawPath214(ctx,points,project,flat){
 if(!points.length)return
 ctx.save()
 ctx.beginPath()
 for(let i=1;i<points.length;i++){
  const arc=surfaceArc214(points[i-1],points[i]),n=Math.max(2,Math.ceil(arc.angle*128))
  let last=null
  for(let j=0;j<=n;j++){
   const p=arc.at(j/n),xy=project(p)
   if(!xy){last=null;continue}
   if(!last)ctx.moveTo(...xy)
   else if(flat&&Math.abs(last[0]-p[0])>Math.PI){
    const edge=Math.sign(last[0])*Math.PI
    const y=last[1]+(p[1]-last[1])*(edge-last[0])/(p[0]+2*edge-last[0])
    ctx.lineTo(...project([edge,y]));ctx.moveTo(...project([-edge,y]));ctx.lineTo(...xy)
   }else ctx.lineTo(...xy)
   last=p
  }
 }
 ctx.lineJoin='round';ctx.lineWidth=5;ctx.strokeStyle='#081219bd';ctx.stroke()
 ctx.lineWidth=2.6;ctx.strokeStyle='#ffcf77';ctx.stroke()
 ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.textBaseline='middle'
 points.forEach((p,i)=>{
  let xy=project(p)
  if(!xy)return
  ctx.beginPath();ctx.arc(...xy,11,0,Math.PI*2)
  ctx.fillStyle='#12232b';ctx.fill();ctx.stroke();ctx.fillStyle='#fff4cc'
  ctx.fillText(i+1,xy[0],xy[1])
 })
 ctx.restore()
}
// Seasonal temperatures and ice are a view of the same terrain and drainage.
function seasonRaster214(base,s,star){
 const {w,h,height,season}=base
 const temperature=new Float32Array(w*h),biome=base.biome.slice()
 let min=Infinity,max=-Infinity,frozen=0,evaporated=0,total=0
 for(let j=0;j<h;j++){
  const sign=j<h/2?1:-1,weight=Math.sin(Math.PI*(j+.5)/h)
  total+=weight*w
  for(let k=j*w;k<(j+1)*w;k++){
   const t=temperature[k]=Math.max(1,base.temperature[k]+(base.climate?climateAt216(base,k,star.timePhase):season[k]*sign*star.wave))
   min=Math.min(min,t);max=Math.max(max,t)
   if(s.giant)continue
   if(height[k]<0){
    if(t<271.3||s.pressure<.00612){biome[k]=16;frozen+=weight}
    else if(s.waterModel&&t>=s.boil){biome[k]=21;evaporated+=weight}
    else biome[k]=height[k]>-650?2:1
   }else if(s.water>1&&s.pressure>.006&&t<270&&base.rain[k]>.18)biome[k]=3
  }
 }
 const frozenSea=frozen/total
 return {...base,min,max,temperature,biome,frozenSea,evaporated:evaporated/total,openSea:Math.max(0,base.cover-frozenSea-evaporated/total)}
}
function shade214(img,w,h,star){
 const stride=new Float32Array(w)
 for(let i=0;i<w;i++)stride[i]=Math.cos(2*Math.PI*((i+.5)/w-.5)-star.noon)
 for(let j=0;j<h;j++){
  const lat=Math.PI*(.5-(j+.5)/h),a=Math.sin(lat)*Math.sin(star.decl),b=Math.cos(lat)*Math.cos(star.decl)
  for(let i=0;i<w;i++){
   const t=Math.min(1,Math.max(0,.5-6*(a+b*stride[i])))
   if(!t)continue
   const k=4*(j*w+i),v=t*t*(3-2*t)
   img[k]*=1-.81*v;img[k+1]*=1-.75*v;img[k+2]=img[k+2]*(1-.65*v)+v*14
  }
 }
}

function surfaceInputs(m,c){
 return {waterModel:c.waterModel||0,flux:m.flux,albedo:m.albedo,ecc:c.e||0,hydrogen:(m.gases.H2||0)/1e6,stage:m.ecology.stage,earth:c.earth,methane:m.gases.CH4||0,mean:m.mean,pressure:m.pressure,water:m.water,gravity:m.gravity,radius:c.radius,giant:m.giant,
  year:c.year,fixed:c.fixed,rotation:m.rotation,boil:m.boil,tilt:m.tilt,cover:m.basinCover,active:m.active,mobile:m.mobile,ice:m.ice,green:['multi','complex','rich'].includes(m.ecology.stage),
  crust:m.crust,kind:m.kind}
}
function savedGlobe(o){
 const p=o.planetProfile
 if(!p||master)return
 const c=JSON.parse(p.context),initial=planetModel(c,p.seed,p.options)
 globeLab(o,surfaceInputs(initial,c),p.seed,p.surface,(cfg,opts,added)=>edit(()=>{
  const changed=['meanC','water','deep'].some(k=>p.options[k]!==opts[k])
  if(changed)Object.assign(p,surveyFields212(planetModel(c,p.seed,opts),c),{options:opts})
  p.surface=cfg
  P.bodies.push(...added)
 }),false,c,p.options)
}
const surfaceNames=['','Deep ocean','Shelf sea','Ice','Highlands','Bare rock','Tundra','Hot desert','Steppe','Wet lowlands','Boreal forest','Temperate forest','Rainforest','Molten rock','Cloud bands','Storm tops','Sea ice','Cold desert','Savanna','Seasonal forest','River valley','Evaporated basin']
const surfaceColors=['000000','11375a','238189','e3f2fa','9f9280','a88c71','969a82','dabb80','a9ab61','887950','406757','4a8057','1a6143','e66428','dbb988','efe4ca','86c2db','b1a597','c1a157','779451','6c9570','c1aa82']
function surfaceTexture(data,s,layer,lighting){
 const {w,h,temperature,plate,biome,height,shade,stress}=data
 const tex=document.createElement('canvas');tex.width=w;tex.height=h
 const ctx=tex.getContext('2d'),img=ctx.createImageData(w,h),dst=img.data
 const rgb=hex=>hex.match(/../g).map(v=>parseInt(v,16))
 const colors=surfaceColors.map(rgb)
 const ramp=(stops)=>Array.from({length:256},(_,i)=>{
  let k=i/255*(stops.length-1),a=rgb(stops[Math.floor(k)]),b=rgb(stops[Math.ceil(k)])
  return a.map((x,j)=>x+(b[j]-x)*(k%1))
 })
 const thermal=ramp(['262066','3357b9','52baca','bfe7bf','f8df75','eb833d','9b2423'])
 const relief=ramp(['081b38','184873','3d95ad','b9d299','bf995d','867166','fffaf4'])
 const ocean=ramp(['081d39','0a2e54','103e65','165883','2d8a9e','65c8c3'])
 const clouds=s.giant?ramp(clouds212[s.palette].slice(1)):null
 const pigment=flora212[s.palette]
 if(!s.giant&&pigment){
  for(let [j,k] of [8,10,11,12].entries())colors[k]=rgb(pigment[j+1])
  colors[18]=colors[8];colors[19]=colors[11];colors[20]=colors[10]
  colors[6]=colors[8].map((v,k)=>v*.42+colors[6][k]*.58)
 }else colors[6]=[153,141,129]
 const mat=pigment&&rgb(pigment[3])
 const plates=['689cb8','ab815e','79b397','ae819f','7280b0','d8b169','5c9e9e','a36a64','b0bc84','907eae','698981','d29564','7595d1'].map(rgb)
 const idx=v=>Math.min(255,Math.max(0,Math.round(v*255)))
 for(let l=0;l<w*h;l++){
  const e=height[l],b=biome[l],i=l%w
  let a=colors[b],v=.56+shade[l]/296
  if(layer==='water'){
   a=b===21?colors[21]:b===16?colors[16]:e<0?[16,57,80]:b===3?[190,201,206]:[64+data.rain[l]*35,70+data.rain[l]*65,71+data.rain[l]*42]
  }else if(layer==='heat')a=thermal[idx((temperature[l]-data.min)/Math.max(.01,data.max-data.min))]
  else if(layer==='relief')a=relief[idx(.5+e/12000)]
  else if(layer==='plates'){
   a=plates[plate[l]%plates.length]
   if(plate[l]!==plate[l+(i===w-1?1-w:1)]||l+w<w*h&&plate[l]!==plate[l+w])
    a=stress[l]>.04?[255,103,70]:stress[l]<-.04?[64,240,255]:[251,237,194]
   if(e<0)v*=.65
  }else{
   v=shade[l]/133
   if(s.giant)a=clouds[idx((e+1.1)/2.5)]
   else if(b===16)a=e< -650?[128,191,218]:[158,214,232]
   else if(b<=2)a=ocean[idx(Math.exp(e/2150))]
   else if(b!==3&&e>=0&&(height[l+(i===w-1?1-w:1)]<0||height[l+(i? -1:w-1)]<0))a=[220,200,145]
   else if(b===13)v=.7+.6*Math.abs(Math.sin(e*.001))
  }
  if(layer==='natural'&&!s.giant&&mat&&((b===9&&s.stage==='microbial')||b===2||b===1&&s.cover>.98)){
   const blend=(b===9?.65:b===2?.34:.14)*Math.min(1,Math.max(0,(temperature[l]-266)/10))
   if(blend>0)a=[a[0]+(mat[0]-a[0])*blend,a[1]+(mat[1]-a[1])*blend,a[2]+(mat[2]-a[2])*blend]
  }
  if((layer==='natural'||layer==='water')&&data.river[l]){
   const strength=data.river[l],frozen=temperature[l]<271.3
   const color=frozen?[175,224,246]:layer==='water'?[54,209,255]:[29,133,184]
   const t=Math.min(1,(layer==='water'?.75:.52)+strength*.1)
   a=[a[0]*(1-t)+color[0]*t,a[1]*(1-t)+color[1]*t,a[2]*(1-t)+color[2]*t];v=1
  }
  dst[l*4]=a[0]*v;dst[l*4+1]=a[1]*v;dst[l*4+2]=a[2]*v;dst[l*4+3]=255
 }
 if(lighting)shade214(dst,w,h,lighting)
 ctx.putImageData(img,0,0)
 return {tex,pixels:img.data}
}
function globeLab(o,s,seed,saved,apply,preview,context,options,pending=[]){
 if(master)return
 pause()
 const giant=s.giant,added=pending.slice(),sites=worlds(o.sys).filter(x=>x.parent===o.id&&isSurface(x)).concat(added)
 const cfg={palette:saved?.palette||'',version:2,seed:saved?.seed||seed,years:saved?.years??90,plates:saved?.plates??14,pins:{...saved?.pins}}
 const d=document.createElement('dialog')
 d.id='atlasGlobe'
 const btn=(id,label,title='')=>'<button type="button" id="'+id+'" title="'+esc(title||label)+'">'+label+'</button>'
 d.innerHTML='<div class="spread globeTitle"><div>'+cap(giant?'Atmospheric atlas':'Surface atlas')+'<h2>'+esc(o.name)+'</h2></div><div class="globeBar">'+btn('glDownload','Export PNG','Save a flat world map of this layer')+btn('glClose','Cancel')+btn('glSave',preview?'Use in survey':'Save map')+'</div></div>'+
 '<div id="glLayout"><div id="glStage"><canvas id="glCanvas" tabindex="0" aria-label="Drag to rotate, use the wheel to zoom, click to inspect"></canvas>'+
 '<div class="globeBar glTop">'+btn('glShape','Flat map')+btn('glGrid','Grid')+btn('glNight','Day / night','Toggle sunlight and night shading')+btn('glMeasure','Measure','Measure a path on the sphere')+btn('glHome','Reset view')+'</div><div class="globeBar glZoom">'+btn('glMinus','−','Zoom out')+btn('glPlus','+','Zoom in')+'</div>'+
 '<div id="glLoading" role="status"></div><div id="glLegend"></div></div>'+
 '<div id="glSide"><div class="globeBar" id="glLayers">'+[['natural',giant?'Clouds':'Terrain'],['heat','Climate'],...giant?[]:[['relief','Relief'],['plates','Plates'],['water','Rivers']]].map(([k,v])=>'<button data-layer="'+k+'">'+v+'</button>').join('')+'</div>'+
 '<section id="glRoute" hidden><b id="glTotal"></b><div id="glLegs"></div><div class="globeBar">'+btn('glUsePoint','Add selected')+btn('glUndoPoint','Undo point')+btn('glClearPath','Clear')+'</div><small>Click to add points · Drag to rotate</small></section>'+
 '<section id="glSun"><div id="glStamp"></div><div id="glDayInfo"></div>'+
 '<div class="globeBar">'+btn('glEarlier','−6h')+btn('glLater','+6h')+btn('glNow','Game time')+'</div>'+
 '<select id="glSeas" aria-label="Preview northern seasons"><option value="">Preview season · North</option><option value="0">Spring equinox</option><option value="0.25">Summer solstice</option><option value="0.5">Autumn equinox</option><option value="0.75">Winter solstice</option></select></section>'+
 '<div id="glFacts"></div><div id="glRead"></div><details id="glOutlook"><summary>7-day forecast</summary><div id="glWeather"></div></details>'+
 '<div id="glLocations">'+select('Location','glSite',[],'')+'<div class="globeBar">'+btn('glPin','Pin here')+btn('glFind','Locate')+btn('glRemove','Unpin')+'</div></div>'+
 btn('glAdd','+ Add location here')+
 '<div class="glControls">'+input('Mean temp · °C','glMean',options.meanC??'','number','step="any" min="-273.14" max="50000"')+
 input(giant?'Deep water · %':'Water depth · m','glWater',options[giant?'deep':'water']??'','number','step="any" min="0" max="'+(giant?100:context.radius*300)+'"')+'</div>'+
 '<div class="spread"><small>Blank uses the survey model</small>'+btn('glAuto','Reset both')+'</div>'+
 select(giant?'Cloud colors':'Life pigments','glPalette',[['','Automatic'],...Object.entries(giant?clouds212:flora212).map(([k,v])=>[k,v[0]])],cfg.palette)+
 '<div id="glSwatch"></div>'+
 '<div class="glSeed">'+input('Map seed','glSeed',cfg.seed,'text','maxlength="60"')+btn('glRoll','Reroll ↻')+'</div>'+
 (giant?'':'<label>Plates <output id="glCount"></output><input type="range" id="glPlates" min="5" max="28" value="'+cfg.plates+'"></label><label>Drift time <output id="glTime"></output><input type="range" id="glYears" min="0" max="250" step="5" value="'+cfg.years+'"></label>')+
 '<small id="glHelp">'+(giant?'Cloud belts at the one-bar level.':s.mobile?'Plate motion raises collision ranges and opens rifts.':'Limited plate motion for this crust.')+' Rerolling preserves survey conditions.</small>'+

 '<p>Drag to rotate · Scroll to zoom · Click to inspect'+(preview?' · Save the survey to keep changes.':'')+'</p></div></div>'
 document.body.append(d);d.showModal()
 const cv=$('glCanvas'),ctx=cv.getContext('2d'),stage=$('glStage')
 const tau=2*Math.PI,pi=Math.PI,deg=180/pi,clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
 const wrap=x=>x-tau*Math.floor((x+pi)/tau)
 let lon=0,lat=.18,zoom=1,flat=false,grid=false,layer='natural',point=[0,.18],drag=null,data,texture,frame,worker,timer,dead=false
 const distances=[],route=[]
 let measuring=false,night=false,viewTime=P.time,base
 const kmLabel=x=>x.toLocaleString('en',{maximumFractionDigits:x<10?3:1})+' km'
 function routePanel(){
  $('glMeasure').classList.toggle('on',measuring)
  $('glMeasure').setAttribute('aria-pressed',String(measuring))
  $('glRoute').hidden=!measuring
  $('glUndoPoint').disabled=$('glClearPath').disabled=!route.length
  $('glTotal').textContent=route.length?route.length+' points · '+kmLabel(distances.reduce((a,b)=>a+b,0)):'Click points on the surface'
  $('glLegs').innerHTML=distances.map((km,i)=>kv((i+1)+' → '+(i+2),kmLabel(km))).join('')
  $('glLegs').scrollTop=$('glLegs').scrollHeight
  cv.classList.toggle('measuring',measuring)
  draw()
 }
 function appendPoint(p){
  if(route.length){
   const d=surfaceArc214(route.at(-1),p).angle*s.radius
   if(d<1e-7)return
   distances.push(d)
  }
  route.push(p.slice());routePanel()
 }
 on('glMeasure',()=>{measuring=!measuring;routePanel();$('glSide').scrollTop=0})
 on('glUndoPoint',()=>{route.pop();distances.pop();routePanel()})
 on('glClearPath',()=>{route.length=distances.length=0;routePanel()})
 on('glUsePoint',()=>appendPoint(point))
 function showTime(t){
  if(!base)return
  if(!Number.isFinite(t)||t< -1.17e7||t>6.6e7){$('glStamp').textContent='Outside the calendar range';return}
  viewTime=t
  data=seasonRaster214(base,s,solar214(s,t))
  $('glStamp').textContent=(viewTime===P.time?'Game · ':'Preview · ')+stamp(viewTime).replace('T',' ')
  $('glNow').disabled=viewTime===P.time
  $('glSeas').disabled=!solar214(s,t).yr
  if(!giant)$('glIce').innerHTML=kv('Open / ice-covered',+(data.openSea*100).toFixed(1)+'% / '+ +(data.frozenSea*100).toFixed(1)+'%')+(data.evaporated>.0005?kv('Evaporated basins',+(data.evaporated*100).toFixed(1)+'%'):'')
  paint()
 }
 on('glNight',()=>{
  night=!night;$('glNight').classList.toggle('on',night)
  $('glNight').setAttribute('aria-pressed',String(night));paint()
 })
 $('glNight').setAttribute('aria-pressed','false')
 on('glNow',()=>showTime(P.time))
 on('glEarlier',()=>showTime(viewTime-6))
 on('glLater',()=>showTime(viewTime+6))
 $('glSeas').onchange=()=>{
  if(!base||!field('glSeas'))return
  const star=solar214(s,viewTime)
  const target=val('glSeas')
  $('glSeas').value=''
  if(star.yr)showTime(viewTime+((orbitalPhase216(s,target,true)-star.timePhase+1)%1)/star.yr)
 }
 const scene=()=>{
  let w=cv.width,h=cv.height,r=.428*Math.min(w,h)*zoom
  return {w,h,r,ox:w/2,oy:h/2}
 }
 function project([x,y]){
  const {w,h,r,ox,oy}=scene()
  if(flat){let k=Math.min(w,h*2)*.96/tau;return [ox+x*k,oy-y*k]}
  let a=x-lon,b=Math.cos(y),z=b*Math.cos(a),up=Math.sin(y)
  if(z*Math.cos(lat)+up*Math.sin(lat)<0)return null
  return [ox+r*b*Math.sin(a),oy-r*(up*Math.cos(lat)-z*Math.sin(lat))]
 }
 function unproject(x,y){
  const {w,h,r,ox,oy}=scene()
  if(flat){let k=Math.min(w,h*2)*.96/tau;return Math.abs(x-ox)<=pi*k&&Math.abs(y-oy)<=pi/2*k?[(x-ox)/k,(oy-y)/k]:null}
  x=(x-ox)/r;y=(oy-y)/r
  if(x*x+y*y>1)return null
  const z=Math.sqrt(Math.max(0,1-x*x-y*y))
  return [wrap(lon+Math.atan2(x,z*Math.cos(lat)-y*Math.sin(lat))),Math.asin(clamp(y*Math.cos(lat)+z*Math.sin(lat),-1,1))]
 }
 function render(){
  frame=0
  if(!texture||dead)return
  const {w,h,r,ox,oy}=scene()
  ctx.clearRect(0,0,w,h)
  if(flat){
   let width=.96*Math.min(w,2*h)
   ctx.drawImage(texture.tex,ox-width/2,oy-width/4,width,width/2)
  }else{
   const sin=Math.sin(lat),cos=Math.cos(lat),W=data.w,H=data.h,src=texture.pixels
   const image=ctx.createImageData(w,h),dest=image.data
   for(let j=Math.max(0,Math.floor(oy-r));j<Math.min(h,oy+r);j++){
    const y=(oy-j)/r,edge=Math.sqrt(Math.max(0,1-y*y))*r
    for(let i=Math.max(0,Math.ceil(ox-edge));i<Math.min(w,ox+edge);i++){
     let x=(i-ox)/r,z=Math.sqrt(Math.max(0,1-x*x-y*y))
     let u=(lon+Math.atan2(x,z*cos-y*sin))/tau+.5,v=.5-Math.asin(clamp(y*cos+z*sin,-1,1))/pi
     let k=4*(Math.min(H-1,Math.floor(v*H))*W+Math.floor((u-Math.floor(u))*W))
     let b=(j*w+i)*4,light=layer==='natural'?.66+.38*z+.14*y-.16*x:.97
     let rim=layer==='natural'&&s.pressure>.005?Math.max(0,1-5*z):0
     dest[b]=src[k]*light+rim*85;dest[b+1]=src[k+1]*light+rim*145;dest[b+2]=src[k+2]*light+rim*185;dest[b+3]=255
    }
   }
   ctx.putImageData(image,0,0)
   ctx.beginPath();ctx.arc(ox,oy,r,0,tau);ctx.lineWidth=1.4;ctx.strokeStyle='#aedbea88';ctx.shadowBlur=15;ctx.shadowColor='#aaddff';ctx.stroke();ctx.shadowBlur=0
  }
  if(grid){
   ctx.lineWidth=1;ctx.strokeStyle='#def5ff60';ctx.beginPath()
   for(let k=-180;k<180;k+=30)for(let meridian of [true,false]){
    if(!meridian&&Math.abs(k)>=90)continue
    let last=false
    for(let a=-180;a<=180;a++){
     let p=project(meridian?[k/deg,a/(2*deg)]:[a/deg,k/deg])
     if(p){if(last)ctx.lineTo(...p);else ctx.moveTo(...p)}
     last=!!p
    }
   }
   ctx.stroke()
  }
  function marker(p,label){
   const xy=project(p)
   if(!xy)return
   const [x,y]=xy
   ctx.beginPath();ctx.arc(x,y,label?4:8,0,tau)
   ctx.lineWidth=3;ctx.strokeStyle='#101719';ctx.stroke();ctx.lineWidth=1.5;ctx.strokeStyle=label?'#ffcf85':'white';ctx.stroke()
   if(label){ctx.font='bold 13px system-ui';ctx.strokeStyle='#08090a';ctx.lineWidth=3;ctx.strokeText(label,x+8,y+3);ctx.fillStyle='#ffdda2';ctx.fillText(label,x+8,y+3)}
  }
  if(!measuring||!route.length)marker(point)
  for(let x of sites)if(cfg.pins[x.id])marker(cfg.pins[x.id],x.name)
  if(measuring)drawPath214(ctx,route,project,flat)
 }
 function draw(){if(!frame)frame=requestAnimationFrame(render)}
 function inspect(){
  if(!data)return
  const [x,y]=point,i=clamp(Math.floor((x/tau+.5)*data.w),0,data.w-1),j=clamp(Math.floor((.5-y/pi)*data.h),0,data.h-1),k=j*data.w+i
  let coord=Math.abs(y*deg).toFixed(1)+'°'+(y<0?'S':'N')+' · '+Math.abs(x*deg).toFixed(1)+'°'+(x<0?'W':'E')
  $('glRead').innerHTML=cap(coord)+kv('Region',surfaceNames[data.biome[k]])+kv('Seasonal mean',shortTemp(data.temperature[k]))+kv('Annual mean',shortTemp(base.temperature[k]))+
   (giant?'':kv(data.height[k]<0?'Depth':s.cover?'Elevation':'Relative height',Math.round(Math.abs(data.height[k])).toLocaleString()+' m')+kv('Plate',1+data.plate[k]))
  if(!giant){
   $('glRead').innerHTML+=kv('Moisture index',Math.round(data.rain[k]*100)+' / 100')+
    (data.river[k]?kv('Watercourse',(data.temperature[k]<271.3?'Frozen · ':'')+(data.river[k]>3?'Major river':'Tributary')):'')
  }
  const f=forecast213(s,base,k,x,y,viewTime,cfg.seed)
  $('glDayInfo').innerHTML=kv('Season',localSeason214(s,solar214(s,viewTime),y))+
   kv('Now',f.sun)+(f.locked?kv('Solar cycle','Synchronous'):kv('Light / dark',duration213(f.daytime)+' / '+duration213(f.solar-f.daytime)))+
   (f.transition?kv('Next',f.transition):'')
  $('glWeather').innerHTML=forecastPanel213(f)
  if(sites.length)$('glFind').disabled=$('glRemove').disabled=!cfg.pins[field('glSite')]
 }
 function paint(){
  if(!data)return
  texture=surfaceTexture(data,s,layer,night?solar214(s,viewTime):null)
  for(let b of $('glLayers').children)b.classList.toggle('on',b.dataset.layer===layer)
  $('glLegend').innerHTML=layer==='heat'?shortTemp(data.min)+'<i class="glThermal"></i>'+shortTemp(data.max):
   layer==='water'?'Blue · rivers &amp; seas　 Pale blue · frozen water':layer==='relief'?'−6 km<i class="glHeight"></i>+6 km':layer==='plates'?'<span style="color:#ff9077">Collision</span> · <span style="color:#78edf8">Rift</span> · Shear':
   (giant?'One-bar clouds':'Seasonal surface · '+Math.round(s.radius).toLocaleString()+' km radius')
  inspect();draw()
 }
 const opts={...options},waterKey=giant?'deep':'water',paletteList=giant?clouds212:flora212
 const star=spectral(by(o.sys))
 function updatePalette(){
  s.star=star
  s.palette=palette212(s,cfg.seed,cfg.palette)
  const p=paletteList[s.palette]
  $('glPalette').disabled=!p
  $('glSwatch').innerHTML=p?'<div>'+p.slice(1).map(hex=>'<i style="background:#'+hex+'"></i>').join('')+'</div>'+esc(star+' star · '+p[0]):'No surface pigments'
 }
 function updateSurvey(){
  const fields=[['glMean','meanC'],['glWater',waterKey]]
  for(let [id,key] of fields){
   const el=$(id)
   if(!el.validity.valid){$('glLoading').hidden=false;$('glLoading').textContent=el.validationMessage;return false}
   if(el.value==='')delete opts[key]
   else opts[key]=Number(el.value)
  }
  try{
   s=surfaceInputs(planetModel(context,seed,opts),context)
  }catch(err){
   $('glLoading').hidden=false;$('glLoading').textContent=err.message;return false
  }
  const parent=o.parent?by(o.parent):o
  s.orbitStart=(parent.a||0)/360;s.retro=!!parent.retro
  s.seasonStart=o.id==='Earth'?-3.5/365.25:surveyRng('seasons/'+(o.seasonKey||o.id))()
  $('glMean').placeholder=(s.mean-273.15).toFixed(1)
  $('glWater').placeholder=String(+s.water.toPrecision(4))
  $('glFacts').innerHTML=kv(giant?'One bar':'Survey mean',shortTemp(s.mean))+
   (giant?'':kv('Ocean basins',+(s.cover*100).toFixed(2)+'%'))+kv('Life',lifeStages[s.stage])+
   '<small>'+esc(s.crust)+' · '+(+s.tilt.toFixed(1))+'° tilt</small><div id="glIce"></div>'
  $('glFacts').insertAdjacentHTML('beforeend','<div id="glBands"></div>')
  updatePalette()
  return true
 }
 function displaySites(id){
  $('glLocations').hidden=!sites.length
  $('glSite').replaceChildren(...sites.map(x=>new Option(x.name,x.id)))
  if(id)$('glSite').value=id
  searchSelect($('glSite'))
  $('glFind').disabled=$('glRemove').disabled=!cfg.pins[field('glSite')]
 }
 displaySites()
 $('glOutlook').ontoggle=()=>{
  const outlook=$('glOutlook')
  if(outlook.open)outlook.after($('glFacts'))
  else $('glRead').before($('glFacts'))
 }
 on('glAdd',()=>addPoint212(o,giant,sites,x=>{
  sites.push(x);added.push(x);cfg.pins[x.id]=point.slice()
  displaySites(x.id);inspect();draw()
 }))
 $('glPalette').onchange=()=>{
  cfg.palette=field('glPalette')
  updatePalette()
  if(data){layer='natural';paint()}
 }
 $('glWater').oninput=$('glMean').oninput=generate
 on('glAuto',()=>{$('glMean').value=$('glWater').value='';generate()})
 const source=surveyRng.toString()+'\n'+surfaceRaster.toString()+'\nonmessage=e=>{let m=surfaceRaster(...e.data);postMessage(m,Object.values(m).filter(x=>ArrayBuffer.isView(x)).map(x=>x.buffer))}'
 const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
 function generate(){
  clearTimeout(timer);worker?.terminate();worker=null
  $('glDownload').disabled=$('glSave').disabled=true
  cfg.seed=field('glSeed')
  if(!updateSurvey())return
  if(!giant){
   cfg.plates=val('glPlates');cfg.years=val('glYears')
   $('glCount').value=cfg.plates;$('glTime').value=cfg.years+' Myr'
  }
  $('glLoading').hidden=false;$('glLoading').textContent=!cfg.seed?'Enter a map seed':giant?'Tracing cloud belts…':'Building crust and climate…'
  if(!cfg.seed)return
  timer=setTimeout(()=>{
   if(dead)return
   worker=new Worker(url)
   worker.onmessage=e=>{
    if(dead||e.target!==worker)return
    base=e.data;showTime(viewTime);worker.terminate()
    if(base.climate){
     const band=lat=>{
      let total=0,area=0
      for(let j=0;j<base.h;j++){
       const a=90-180*(j+.5)/base.h
       if(Math.abs(a-lat)>5)continue
       const weight=Math.cos(a*Math.PI/180)
       for(let k=j*base.w;k<(j+1)*base.w;k++)total+=base.temperature[k]*weight
       area+=base.w*weight
      }
      return shortTemp(total/area)
     }
     $('glBands').innerHTML='<details><summary>Annual temperatures by latitude</summary>'+kv('North · 85–90°',band(90))+kv('Equator · ±5°',band(0))+kv('South · 85–90°',band(-90))+'<small>Area-weighted means across land and ocean.</small></details>'
    }
    $('glLoading').hidden=true;$('glDownload').disabled=$('glSave').disabled=false
   }
   worker.onerror=()=>{$('glLoading').textContent='Generation failed. Try a different seed.'}
   worker.postMessage([s,cfg,1280])
  },140)
 }
 function fit(){
  const a=stage.getBoundingClientRect(),ratio=Math.min(1.45,1150/a.width,850/a.height)
  cv.width=Math.round(a.width*ratio);cv.height=Math.round(a.height*ratio);draw()
 }
 const observer=new ResizeObserver(fit);observer.observe(stage)
 d.onclose=()=>{dead=true;observer.disconnect();clearTimeout(timer);cancelAnimationFrame(frame);worker?.terminate();URL.revokeObjectURL(url);d.remove()}
 on('glClose',()=>d.close())
 on('glSave',()=>{apply(cfg,opts,added);d.close()})
 on('glRoll',()=>{$('glSeed').value=uid().slice(-8);generate()})
 $('glSeed').oninput=generate
 if(!giant)$('glPlates').oninput=$('glYears').oninput=generate
 for(let b of $('glLayers').children)b.onclick=()=>{layer=b.dataset.layer;paint()}
 on('glDownload',()=>texture.tex.toBlob(blob=>{
  if(!blob)return
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=o.name+' - '+layer+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }))
 function projection(){
  $('glShape').textContent=flat?'Globe':'Flat map'
  $('glPlus').disabled=$('glMinus').disabled=flat;draw()
 }
 on('glShape',()=>{flat=!flat;projection()})
 on('glGrid',()=>{grid=!grid;$('glGrid').classList.toggle('on',grid);draw()})
 on('glHome',()=>{zoom=1;lon=0;lat=.18;flat=false;projection()})
 {
  $('glSite').onchange=()=>{inspect();if(cfg.pins[field('glSite')])$('glFind').click()}
  on('glPin',()=>{cfg.pins[field('glSite')]=point.slice();inspect();draw()})
  on('glRemove',()=>{delete cfg.pins[field('glSite')];inspect();draw()})
  on('glFind',()=>{let p=cfg.pins[field('glSite')];if(p){point=p;[lon,lat]=point;inspect();$('glOutlook').open=false;$('glSide').scrollTop=0;draw()}})
 }
 const magnify=f=>{zoom=clamp(zoom*f,.7,5);draw()}
 on('glPlus',()=>magnify(1.35));on('glMinus',()=>magnify(1/1.35))
 cv.onwheel=e=>{if(!flat){e.preventDefault();magnify(Math.exp(-.001*e.deltaY))}}
 cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,lon,lat}}
 cv.onpointermove=e=>{
  if(!drag||flat)return
  const r=scene().r*cv.clientWidth/cv.width
  lon=wrap(drag.lon+(drag.x-e.clientX)/r);lat=clamp(drag.lat+(e.clientY-drag.y)/r,-pi/2,pi/2);draw()
 }
 cv.onpointerup=e=>{
  if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5){
   let a=cv.getBoundingClientRect(),p=unproject((e.clientX-a.left)*cv.width/a.width,(e.clientY-a.top)*cv.height/a.height)
   if(p){
    if(measuring){
     const px=(e.clientX-a.left)*cv.width/a.width,py=(e.clientY-a.top)*cv.height/a.height
     let best=10*cv.width/a.width
     for(let site of sites){
      const pin=cfg.pins[site.id],xy=pin&&project(pin)
      if(!xy)continue
      const gap=Math.hypot(px-xy[0],py-xy[1])
      if(gap<best){best=gap;p=pin}
     }
     appendPoint(p)
    }
    point=p;inspect();$('glOutlook').open=false;$('glSide').scrollTop=0;draw()
   }
  }
  drag=null
 }
 cv.onpointercancel=()=>drag=null
 fit();generate()
}

// Speculative reflected colors, ordered from dry cover to dense canopy.
// Weights are creative priors, not measurements of alien ecology.
const flora212={
 green:['Fern green','aeae62','416457','4b865c','196445'],
 jade:['Blue jade','92b793','235568','268980','145865'],
 purple:['Amethyst','bc8ba7','49325f','865392','582668'],
 wine:['Wine red','cd9573','663342','aa4854','712439'],
 gold:['Amber','dcca76','896332','d5983e','976133'],
 dark:['Near-black plum','816775','292438','462d48','231c30'],
 coral:['Coral','e1b185','8b434a','d17261','9f4042'],
 indigo:['Indigo','9e99bc','363962','535797','272e62']
}
const clouds212={
 honey:['Honey and cream','694834','c49467','ecce9c','f7ebd7'],
 blue:['Methane blue','11274c','2767a2','76c4da','d4f0fc'],
 opal:['Opal haze','36737d','74b7b6','bde5dd','ebf4ed'],
 copper:['Copper clouds','572d38','aa5036','df9263','faddad'],
 silver:['Pearl grey','394052','858b98','c9c8bf','f7f5ee'],
 violet:['Twilight violet','2e2440','65547e','b397b2','ffe2d2'],
 ember:['Ember','441b2a','a14329','ed8743','ffe7a8']
}
function palette212(s,seed,choice){
 const list=s.giant?clouds212:flora212
 if(s.stage==='none'&&!s.giant)return ''
 if(Object.hasOwn(list,choice))return choice
 if(s.earth&&!s.giant)return 'green'
 const rand=surveyRng('atlas-palette/'+seed+'/'+s.star)
 let weights
 if(s.giant){
  weights=s.mean>850?[1,0,0,4,1,2,7]:s.methane>=10000?[1,6,5,1,3,2,0]:[5,2,2,4,3,2,0]
 }else{
  weights=({M:[1,2,5,4,1,7,2,2],K:[3,4,4,2,2,3,2,4],G:[8,3,3,2,3,1,2,1],F:[3,1,2,3,6,2,5,1]})[s.star]||[2,2,2,4,5,3,5,2]
  if(s.stage==='microbial'){weights[2]+=5;weights[6]+=3}
 }
 let pick=rand()*weights.reduce((a,b)=>a+b,0)
 return Object.keys(list).find((_,i)=>(pick-=weights[i])<0)
}
function surveyFields212(m,c){
 return {waterModel:c.waterModel||0,version:'2.16.0',surfaceInputs:surfaceInputs(m,c),ecology:{stage:m.ecology.stage,soil:m.ecology.soil,compatibility:m.ecology.compatibility,food:m.ecology.food},
  kind:m.kind,giant:m.giant,mean:m.mean,pressure:+m.pressure.toPrecision(4),sections:m.sections}
}
function addPoint212(o,giant,sites,accept){
 const kinds=giant?['Atmospheric research station','Floating habitat','Other']:['City','Outpost','Settlement','Port','Research station','Biodome','Mine','Habitat','Logistics base','Other']
 const d=document.createElement('dialog')
 d.id='pointEditor'
 d.innerHTML='<form><h2>Add location</h2>'+cap(o.name)+input('Name','pointName','','text','required maxlength="90"')+
  select('Location type','pointKind',kinds.map(k=>[k,k]),kinds[0])+
  '<label><input type="checkbox" id="pointGM" '+(o.gm?'checked':'')+'> GM only</label><label><input type="checkbox" id="pointNote" checked> Create Obsidian note on push</label>'+
  '<p>Saved with the map or survey.</p><div class="globeBar"><button type="button" id="pointCancel">Cancel</button><button class="primary">Add at point</button></div></form>'
 document.body.append(d)
 d.onclose=()=>d.remove()
 on('pointCancel',()=>d.close())
 $('pointName').oninput=e=>e.target.setCustomValidity('')
 d.firstChild.onsubmit=e=>{
  e.preventDefault()
  const name=field('pointName'),kind=field('pointKind'),id=uid()
  if(!name||sites.some(x=>x.name.toLowerCase()===name.toLowerCase())){
   $('pointName').setCustomValidity('Choose a distinct name for this location.')
   $('pointName').reportValidity();return
  }
  const note=$('pointNote').checked?'Starmap/Locations/'+(o.name+' - '+name).replace(/[\\/:*?"<>|#^[\]]/g,'-')+' '+id.slice(-6):''
  accept({id,name,note,sys:o.sys,parent:o.id,type:kind==='Floating habitat'?'Habitat':'Station',surfaceKind:kind,r:0,a:0,m:0,period:0,retro:false,gm:$('pointGM').checked})
  d.close()
 }
 if(!embedded){$('pointNote').checked=false;$('pointNote').parentElement.hidden=true;$('pointGM').parentElement.hidden=true}d.showModal()
}

let pendingSystem=null
function leaveGenerator(){
 surveyResize?.disconnect()
 $('studio').hidden=true
 for(let n of document.querySelectorAll('main,footer,header> :not(.switch)'))n.inert=false
 $('studioTab').className=''
 toolbar();layout();if(embedded)send('ready',{changed:undoStack.length>0})
}
function generator(q=null,existing=null){
 if(master)return
 pause();unfollow();resetTool();results.hidden=true
 if(embedded)send('editing');let state=surveyState(existing),developed=state.originals.length>0,local=existing?worlds(existing.id):[]
 let prior=existing?.survey,defaults27=prior?.settings||{}
 let hasBelt=local.some(b=>b.type==='Belt'||b.type==='Dwarf planet'),customMass=existing&&(!existing.blank||existing.m!==1)?existing.m:0
 const tuning=[
 ['average','Average planets',1,16,1,null],
 ['spread','Count variation ±',0,5,1,null],
 ['spacing','Min. spacing · mutual Hill radii',6,16,1,6],
 ['weight','Planet mass ×',.5,1.5,.05,1],
 ['giants','Giant odds ×',0,3,.1,1],
 ['eccentricity','Eccentricity ×',.25,2,.05,1],
 ['moons','Moon abundance ×',0,2,.1,1],
 ['dwarfs','Dwarfs per belt',0,8,1,null]]
 let host=$('studio'),oldGates=existing?worlds(existing.id).filter(b=>b.type==='Gate'):[],settled=existing&&population(existing)>0
 host.hidden=false
 for(let n of document.querySelectorAll('main,footer,header> :not(.switch)'))n.inert=true
 $('physical').className=$('network').className='';$('studioTab').className='on'
 host.style.top=document.querySelector('header').getBoundingClientRect().bottom+'px'
 let toggle=(id,title,checked)=>'<label><input type="checkbox" id="'+id+'" '+(checked?'checked':'')+'> '+title+'</label>'
 let sector=existing?.sector||P.sectors.find(z=>q&&inside(q,z))?.id||''
 host.innerHTML='<form id="studioForm"><div class="spread"><div>'+cap(existing?'Catalogue entry':'New survey')+'<h2>System generator</h2></div>'+row('<button type="button" id="exitStudio">Cancel</button>','<button class="primary" id="commitStudio">'+(developed?'Apply changes':existing?'Populate system':q?'Build system':'Build system')+'</button>')+'</div><div class="studioGrid"><section>'+
 input('System name','genName',existing?.name||'','text','required maxlength="60"')+select('Sector','genSector',[['',q?'Unassigned':'From map position'],...P.sectors.map(pair)],sector)+
 '<div class="spread">'+input('Seed','genSeed',prior?.seed||uid().slice(-8),'text','required')+'<button type="button" id="reroll">New seed ↻</button></div>'+
 select('System architecture','genStyle',Object.entries(architectures),defaults27.style||'auto')+
 '<small id="solHint" hidden>Usually 6–10 worlds. Rocky inner orbits give way to distant giants. Set variation to zero for a fixed target.</small>'+
 '<details id="tuning"><summary>Generation settings · 8</summary><div class="tuneGrid">'+tuning.map(([key,title,min,max,step,d])=>input(title,'tune_'+key,defaults27.tune?.[key]??d??'','number','min="'+min+'" max="'+max+'" step="'+step+'" placeholder="Auto"')).join('')+'</div><small>Average and variation set a target. Locks and orbital spacing take priority. Giant odds apply to weighted rolls.</small><button id="resetTune" type="button">Reset settings</button></details>'+
 select('Rocky world in the habitable zone','genHab',[['field','Any outcome'],['colony','Require a candidate'],['barren','Exclude candidates']],prior?.mode||(existing?(existing.unsuitable||outpost(existing)?'barren':'colony'):'field'))+
 toggle('reserveZone','Keep gas giants outside the HZ',!!defaults27.reserve)+
 select('Star','genStar',[['','Weighted roll'],...Object.keys(spectra).map(t=>[t,t+' · '+spectra[t][1]+' M☉'])],existing?spectral(existing):'')+
 number('Star mass · solar','genMass',customMass||1,.075,100)+toggle('rollStar','Reroll star with seed',!existing)+
 '<details><summary>Disk and orbit settings</summary>'+input('Metallicity · [Fe/H]','genMetal',defaults27.metal??'','number','min="-1.5" max=".7" step="any" placeholder="Roll with seed"')+
 toggle('circles','Circular orbits only',!!defaults27.circular)+'<small>Applies to new planets. Locked families keep their orbits.</small></details>'+
 (developed?toggle('addWorlds','Add extra planets',false):'')+
 toggle('genGates',oldGates.length?'Keep existing gates':'Gate endpoints',existing?oldGates.length>0:false)+number('Unpaired gates','genCount',oldGates.length||2,1,Math.max(12,oldGates.length))+
 toggle('genPop',settled?'Keep current population':'Populated',existing?!!settled:true)+number('Residents','genResidents',settled?population(existing):1000000,1,1e13)+
 toggle('genMoons','Generate moons',defaults27.moons!==false)+select('Debris belts and dwarf planets','genBelt',hasBelt?[['off','Preserve existing']]:[['auto','Roll with seed'],['on','Include a belt'],['off','None']],hasBelt?'off':defaults27.belts||(developed?'off':'auto'))+
 toggle('systemDraft',existing?.note?'Linked system note in Obsidian':'Create system note in Obsidian',!!existing?.note)+
 '<p id="genError" role="alert"></p></section><section><div id="lockSummary"></div><div id="survey"></div><details><summary>Passage estimate</summary><div id="forecast"></div></details><details><summary>System note preview</summary><pre id="genMd"></pre><button type="button" id="draftDownload">Download Markdown</button></details></section></div></form>'
 bindArchitecture()
 host.scrollTop=0
 if(existing)for(let k of ['genName','genSector'])$(k).disabled=true
 if(hasBelt)$('genBelt').disabled=true
 if(settled)$('genPop').disabled=$('genResidents').disabled=true
 if(oldGates.length)$('genGates').disabled=$('genCount').disabled=true
 $('genSector').parentElement.hidden=true;$('systemDraft').parentElement.hidden=!embedded
 if(existing?.note)$('systemDraft').disabled=true
 let model
 function lockBox(b){
 if(b.kind!=='Planet')return ''
 let key=b.source||b.name,forced=state.protectedIds.has(key)
 return '<label class="worldLock" title="'+(forced?'Preserved because this family has linked records, facilities or assignments':'Keep this planet and its moons on the next roll')+'"><input type="checkbox" aria-label="Lock '+esc(b.name)+'" data-keep="'+esc(key)+'" '+(state.kept.has(key)?'checked ':'')+(forced?'disabled':'')+'> '+(forced?'Linked':'')+'</label>'
 }
 $('survey').onchange=e=>{
 let key=e.target.dataset.keep;if(!key)return
 let body=model.bodies.find(b=>(b.source||b.name)===key)
 if(e.target.checked)state.kept.set(key,{body,moons:model.moons.filter(x=>x.host===body.name)})
 else state.kept.delete(key)
 }
 let baseSeed=field('genSeed')
 function onSetup(e){
 if(e.target.id==='genStyle'&&field('genStyle')==='sol'&&!developed&&!state.kept.size){
 customMass=1;$('genStar').value='G';$('rollStar').checked=false
 }
 if(e.target.id==='genMass'){
 customMass=val('genMass')
 if(!(customMass>=.075&&customMass<=100))return
 $('genStar').value=spectral({m:customMass})
 $('rollStar').checked=false
 }
 if(e.target.id==='genStar'){customMass=0;$('rollStar').checked=!field('genStar')}
 if(e.target.id==='rollStar'&&!$('rollStar').checked&&!field('genStar'))$('genStar').value=model.star
 if(field('genSeed')!==baseSeed){
 for(let {body} of state.originals)if(!state.kept.has(body.source))state.replaced.add(body.source)
 if($('rollStar').checked){$('genStar').value='';customMass=0}
 baseSeed=field('genSeed')
 }
 render()
 }
 function render(){
 let g=$('genGates').checked,p=$('genPop').checked
 $('genCount').parentElement.hidden=!g;$('genResidents').parentElement.hidden=!p
 $('genCount').disabled=!g||!!oldGates.length;$('genResidents').disabled=!p||!!settled
 let routes=g&&!oldGates.length?clamp(Math.floor(val('genCount')||0),0,12):0
 let settings={rollStar:$('rollStar').checked,style:field('genStyle'),reserve:$('reserveZone').checked,circular:$('circles').checked,moons:$('genMoons').checked,belts:field('genBelt'),metal:field('genMetal')===''?null:bound27(val('genMetal'),-1.5,.7)}
 let solar=settings.style==='sol'
 $('solHint').hidden=!solar
 $('tune_average').placeholder=solar?'8':field('tune_spread')?'5':'Auto'
 $('tune_spread').placeholder=solar?'2':field('tune_average')?'2':'Auto'
 $('tune_giants').disabled=settings.style!=='auto'
 $('tune_eccentricity').disabled=settings.circular
 $('tune_moons').disabled=!settings.moons
 $('tune_dwarfs').disabled=settings.belts==='off'
 settings.tune=Object.fromEntries(tuning.map(([key,,min,max,step,d])=>{
 let id='tune_'+key,n=field(id)===''?d:bound27(val(id),min,max)
 return [key,n!=null&&step===1?Math.round(n):n]
 }))
 let m=populate({routes,settings},field('genSeed'),field('genStar'),field('genHab'),customMass)
 if(document.activeElement!==$('genMass'))$('genMass').value=m.m
 m.population=p?val('genResidents'):0
 m.name=field('genName')
 state.compose(m,$('addWorlds')?.checked,field('genSeed'))
 model=m
 let candidate=m.candidate
 let removed=state.originals.filter(x=>state.replaced.has(x.body.source))
 let help=developed?'Unlock planets, then choose New seed. Linked families stay protected. Other existing objects stay in place.':'Lock a planet to keep it and its moons across rerolls.'
 $('lockSummary').innerHTML='<p>'+help+'</p>'+(m.hab&&!candidate?'<p class="gold">No rocky candidate in the new habitable zone. Locked orbits stay at their original distances.</p><label><input id="allowMissing" type="checkbox"> Apply without a rocky candidate</label>':'')+(removed.length?'<div class="replacement">Replacing '+removed.map(x=>esc(x.body.name)).join(', ')+' and their moons. <button id="restoreWorlds" type="button">Restore originals</button></div>':'')
 if(removed.length)on('restoreWorlds',()=>{state.replaced.clear();state.kept=new Map(state.originals.map(x=>[x.body.source,x]));render()})
 let count=m.bodies.filter(b=>b.kind==='Planet').length
 $('lockSummary').insertAdjacentHTML('beforeend','<div class="surveyStats"><span>'+m.fixedCount+' kept</span><span>'+(count-m.fixedCount)+' new</span>'+(m.requested!=null&&count!==m.requested?'<span>Target '+m.requested+' · '+count+' placed</span>':'')+'<span>'+removed.length+' removed</span><span>'+m.warnings.length+' warnings</span></div>'+
 (m.warnings.length?'<div class="forecastFlags">'+m.warnings.map(x=>'<p>'+esc(x)+'</p>').join('')+'</div><label><input type="checkbox" id="acceptWarnings"> Keep these exceptions</label>':''))
 $('genError').textContent=''

 let gravity=b=>b.radiusKm?num(b.mass*(6371/b.radiusKm)**2,3)+' g':'—'
 let status=b=>surveyCandidate(b,m)?'Rocky candidate'+(m.band.approx?' · uncertain':''):zonePosition(b,m.band)
 let detail=(b,more='')=>'<div class="bodyRow"><div>'+lockBox(b)+'<b>'+esc(b.name)+'</b>'+'</div><span>'+esc(b.type)+(b.kind==='Planet'?'<small class="'+(inBand27(b,m.band)?'zoneYes':'')+'">'+esc(status(b))+'</small>':'')+'</span><span>'+(b.host?Math.round(b.a*AU).toLocaleString()+' km':num(b.a,4)+' AU')+(b.ecc?'<small>e '+b.ecc+'</small>':'')+'</span><span>'+gravity(b)+'</span><span>'+(Number.isFinite(b.year)?num(b.year,2)+' d':'Fixed')+'</span>'+more+'</div>'
 let md=['# '+(m.name||'Unnamed')+' System','','Starmap '+m.config.version+' · Seed '+m.config.seed+' · '+m.config.pattern,'',m.star+' star · '+m.m+' M☉ · Habitable zone '+m.zone,'',m.config.age+' Gyr · '+m.config.metal+' dex · Ice line '+num(m.config.snow,3)+' AU','','Population · '+m.population.toLocaleString(),'','## Survey','']
 let rows=m.bodies.map((b,i)=>{
 let moons=m.moons.filter(x=>x.host===b.name)
 md.push('- '+b.name+' · '+b.type+' · '+num(b.a,4)+' AU · '+gravity(b)+(b.kind==='Planet'?' · '+status(b)+' · '+b.mass+' M⊕ · e '+(b.ecc||0)+' · '+num(b.flux,3)+' S⊕':''))
 for(let moon of moons)if(!moon.source)moon.year=365.25*Math.sqrt(moon.a**3*332946/b.mass)
 if(moons.length)md.push('','> [!info]- '+b.name+' · Moons ('+moons.length+')',...moons.map(x=>'> - '+x.name+' · '+Math.round(x.a*AU)+' km · '+gravity(x)),'')
 let facts=b.kind==='Planet'?'<div class="worldFacts">'+kv('Mass',num(b.mass,3)+' M⊕')+kv('Stellar flux',num(b.flux,3)+' S⊕')+kv('Radius',b.radiusKm?b.radiusKm.toLocaleString()+' km':'Unknown')+kv('Mean density',b.radiusKm?num(5.514*b.mass*(6371/b.radiusKm)**3,2)+' g/cm³':'Unknown')+kv('Periapsis',num(b.a*(1-(b.ecc||0)),5)+' AU')+kv('Apoapsis',num(b.a*(1+(b.ecc||0)),5)+' AU')+kv('Formation',b.formation||'Unknown')+'</div>':''
 if(!facts&&!moons.length)return detail(b)
 let button='<button type="button" data-more aria-expanded="false" aria-controls="family'+i+'">Details'+(moons.length?' · '+moons.length+' ☾':'')+'</button>'
 return detail(b,button)+'<div id="family'+i+'" class="familyInfo" hidden>'+facts+(moons.length?cap('Moons · '+moons.length)+moons.map(x=>detail(x)).join(''):'')+'</div>'
 }).join('')
 let retained=local.filter(b=>!b.drift&&!m.remove.includes(b.id)&&!m.bodies.some(x=>x.source===b.id)&&!m.moons.some(x=>x.source===b.id))
 if(retained.length)md.push('','## Other retained objects','',...retained.map(b=>'- '+b.name+' · '+b.type))
 $('genMd').textContent=md.join('\n')
 $('survey').innerHTML='<div class="spread"><h2><span style="color:'+spectra[m.star][0]+'">●</span> '+m.star+' star · '+m.m+' M☉</h2><span class="accent">Habitable zone · '+m.zone+'</span></div>'+cap(m.moons.length+' moons · '+(routes+oldGates.length)+' gates · '+(p?m.population.toLocaleString()+' residents':g?'Uninhabited':'Unexplored'))+'<div class="bodyRow cap"><span>Lock / body</span><span>Class</span><span>Orbit</span><span>Gravity</span><span>Period</span></div>'+rows+'<p>Moon distances are measured from the parent. Giant gravity is measured at cloud level. A dash means the radius is unknown.</p>'
 $('survey').querySelector('.spread').insertAdjacentHTML('afterend',surveyGraphic(m,local))
 bindRuler(m,local)
 let opts=m.bodies.filter(b=>b.kind!=='Belt').map(b=>[b.name,b.name+' · '+b.type])
 if(opts.length<2){$('forecast').innerHTML='Two destinations needed.';return}
 $('forecast').innerHTML=cols(select('From','genFrom',opts,opts[0][0]),select('To','genTo',opts,opts[1][0]))+cols(number('Day from epoch','genDay',0,0,1e6),number('Acceleration · g','genG',.3,.001,10))+'<output id="genTrip"></output>'
 for(let k of ['genFrom','genTo'])searchSelect($(k))
 function forecast(){
 let a=m.bodies.find(b=>b.name===field('genFrom')),b=m.bodies.find(b=>b.name===field('genTo'))
 let at=x=>orbitVector(x.source?{...by(x.source),period:x.year}:{a:x.angle,r:x.a,ecc:x.ecc,peri:x.peri,period:x.year},24*val('genDay')),d=dist(at(a),at(b))
 $('genTrip').textContent=a===b||!val('genG')?'Choose two destinations and a positive acceleration.':km(d)+' · Light time '+lightDuration(d*499.0048)+' · '+num(2*Math.sqrt(d/(unitG*val('genG'))),1)+' h · snapshot estimate'
 }
 $('forecast').oninput=forecast;forecast()
 }
 on('resetTune',()=>{for(let [key,,,,,d] of tuning)$('tune_'+key).value=d??'';render()})
 $('survey').onclick=e=>{
 let btn=e.target.closest('[data-more]')
 if(!btn)return
 let box=$(btn.getAttribute('aria-controls'))
 box.hidden=!box.hidden;btn.setAttribute('aria-expanded',String(!box.hidden))
 }
 on('exitStudio',()=>{leaveGenerator();if(embedded&&!P.systems.length)send('cancel')})
 on('reroll',()=>{$('genSeed').value=uid().slice(-8);onSetup({target:$('genSeed')})})
 on('draftDownload',()=>{let a=document.createElement('a');a.download=(model.name||'Survey')+'.md';a.href=URL.createObjectURL(new Blob([$('genMd').textContent]));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)})
 host.querySelector('.studioGrid>section').oninput=onSetup
 $('studioForm').onsubmit=e=>{
 e.preventDefault()
 if($('acceptWarnings')&&!$('acceptWarnings').checked){$('acceptWarnings').focus();$('genError').textContent='Review the orbital warnings before applying.';return}
 if($('allowMissing')&&!$('allowMissing').checked){$('allowMissing').focus();$('genError').textContent='Choose another seed or confirm the missing candidate.';return}
 if(model.m!==val('genMass'))return $('genError').textContent='Check the stellar mass.'
 if(!field('genName')||existing&&P.systems.some(s=>s!==existing&&s.name.toLowerCase()===field('genName').toLowerCase()))return $('genError').textContent='Choose a unique system name.'
 if(!Number.isSafeInteger(model.population)||$('genGates').checked&&!Number.isInteger(val('genCount')))return $('genError').textContent='Enter whole numbers for gates and residents.'
 if(state.replaced.size>model.bodies.filter(b=>b.kind==='Planet'&&!b.source).length)return $('genError').textContent='No free orbits. Try another seed or restore originals.'
 if(existing&&existing.m!==model.m&&worlds(existing.id).some(b=>locked(b.id)))return $('genError').textContent='Undo trips through this star before changing its mass.'
 let spec={model,existing,sector:field('genSector'),draft:$('systemDraft')?.checked?'# '+model.name+' System\n\n<!-- Starmap survey -->\n<!-- /Starmap survey -->\n':''}
 leaveGenerator()
 if(q)placeGenerated(q,spec)
 else{if(focus||target)switchView(0);startTool('generate');pendingSystem=spec}
 }
 render()
}
function placeGenerated(q,{model,existing,sector,draft}){
 let {name,star,m,population}=model,hab=model.candidate,id=existing?.id||uid(),ids=new Map()
 let attrs={m,spectral:star,survey:model.config,blank:false,population,kind:population?(hab?'colony':'outpost'):'outer',unsuitable:!hab}
 edit(()=>{
 if(!existing)P={...emptyStudio(),time:P.time,overlays:P.overlays}
 if(existing){
 if(draft&&!existing.note){
  attrs.note='Starmap/Systems/'+name.replace(/[\\/:*?"<>|#^[\]]/g,'-')+' System'
  attrs.draft=draft
 }
 if(existing.population===population){delete attrs.kind;delete attrs.population}
 P.bodies=P.bodies.filter(b=>!model.remove.includes(b.id))
 if(anchor&&model.remove.includes(anchor))anchor=''
 if(selected&&model.remove.includes(selected))selected=id
 Object.assign(existing,attrs)
 }
 else P.systems.push({id,name,sector:sector||P.sectors.find(z=>inside(q,z))?.id||'',x:q.x,y:q.y,u:q.x,v:q.y,...attrs,note:draft?'Starmap/Systems/'+name.replace(/[\\/:*?"<>|#^[\]]/g,'-')+' System':'',...(draft?{draft}:{})})
 for(let b of [...model.bodies,...model.moons]){
 if(b.source){
 let saved=by(b.source)
 if(saved.description&&saved.description!==b.type)saved.description=b.type
 continue
 }
 let key=uid();ids.set(b.name,key)
 P.bodies.push({id:key,sys:id,name:name+' '+b.name,type:b.kind,parent:ids.get(b.host)||'',a:b.angle,r:b.a,m:b.mass,radiusKm:b.radiusKm,period:0,ecc:b.ecc||0,peri:b.peri||0,formation:b.formation,envelope:!!b.envelope,retro:false,note:'',description:b.type,gm:!!existing?.gm})
 }
 })
 openMap(id)
}

// Reconstruct records from supported data only. Never accept note paths, drafts,
// generated HTML, campaign IDs or arbitrary object properties from a file.
function readSystem215(raw){
 function check(ok,msg='Invalid system data'){if(!ok)throw Error(msg)}
 const number=(v,min,max)=>{check(Number.isFinite(v)&&v>=min&&v<=max,'Invalid or out-of-range number');return v}
 const label=(v,n=120)=>{check(typeof v==='string'&&v.trim()&&v.length<=n&&!/[\x00-\x1f<>\[\]|`]/.test(v),'Check the names and seeds for markup or invalid characters');return v.trim()}
 const choice=(v,list)=>{check(list.includes(v),'Unknown system option');return v}
 const fields=(src,ranges)=>{
  const result={}
  for(const [k,[lo,hi,whole]] of Object.entries(ranges))if(src?.[k]!=null){
   result[k]=number(src[k],lo,hi);if(whole)check(Number.isInteger(result[k]))
  }
  return result
 }
 check(raw?.format==='starmap.system'&&raw.version===1&&Array.isArray(raw.bodies)&&raw.bodies.length<=1000,'Choose a System Studio .system.json file.')
 const x=raw.system,conf=x.survey,t=conf.settings
 const settings={style:choice(t.style,Object.keys(architectures)),belts:choice(t.belts,['auto','off','on']),metal:t.metal==null?null:number(t.metal,-1.5,.7),
  tune:fields(t.tune,{average:[1,16,1],spread:[0,5,1],spacing:[6,16,1],weight:[.5,1.5],giants:[0,3],eccentricity:[.25,2],moons:[0,2],dwarfs:[0,8,1]})}
 for(let k of ['rollStar','reserve','circular','moons'])settings[k]=!!t[k]
 const system={id:uid(),name:label(x.name,60),m:number(x.m,.075,100),spectral:choice(x.spectral,Object.keys(spectra)),population:number(x.population,0,1e13),unsuitable:!!x.unsuitable,blank:false,gm:false,note:'',sector:'',x:0,y:0,u:0,v:0}
 check(Number.isSafeInteger(system.population))
 system.kind=system.population?(system.unsuitable?'outpost':'colony'):'outer'
 system.survey=populate({routes:0,settings},label(conf.seed,100),system.spectral,choice(conf.mode,['field','colony','barren']),system.m).config
 const ids=new Map(),lookup=new Map([[system.id,system]])
 const localKey=id=>{check(typeof id==='string'&&/^i[0-9]{1,60}$/.test(id),'Invalid object ID');return id}
 for(let b of raw.bodies){check(!ids.has(localKey(b.id)),'Duplicate object ID');ids.set(b.id,uid())}
 const bodies=raw.bodies.map(b=>{
  const o={id:ids.get(b.id),name:label(b.name),sys:system.id,type:choice(b.type,['Planet','Moon','Dwarf planet','Asteroid','Gate','Belt','Station','Habitat']),parent:b.parent?ids.get(b.parent):'',note:'',gm:false,
   r:number(b.r,0,1e10),a:number(b.a,-1e6,1e6),m:number(b.m,0,1e7),radiusKm:number(b.radiusKm??0,0,1e8),period:number(b.period??0,0,1e15),ecc:number(b.ecc??0,0,.99),peri:number(b.peri??0,-1e6,1e6),retro:!!b.retro,fixed:!!b.fixed,envelope:!!b.envelope}
  check(o.parent!==undefined&&(!o.fixed||!o.ecc)&&!(o.type==='Belt'&&(o.ecc||o.fixed)),'Invalid parent or orbit')
  for(let k of ['description','formation','surfaceKind'])if(b[k])o[k]=label(b[k])
  if(surfaceHost(o)){check(o.m>0&&o.r>0,'World mass and orbit must be positive');o.seasonKey=localKey(b.seasonKey||b.id)}
  lookup.set(o.id,o);return o
 })
 const ref=id=>lookup.get(id)
 const orbit=b=>b.fixed?Infinity:b.period||365.25*Math.sqrt(b.r**3/(b.parent?ref(b.parent).m/332946:system.m))
 for(const b of bodies){
  check(b.parent?surfaceHost(ref(b.parent))&&(!ref(b.parent).parent||isSurface(b)):b.r>0,'Invalid body hierarchy')
  check(b.type!=='Moon'||b.parent,'Missing moon parent')
  if(!b.r)check(isSurface(b),'Invalid surface location')
 }
 for(const [i,b] of bodies.entries()){
  const p=raw.bodies[i].planetProfile
  if(!p)continue
  check(surfaceHost(b),'Invalid planet survey')
  const c=planetContext(b,ref,orbit);c.relics=false;c.waterModel=p.waterModel===1?1:0
  const u=p.options,options=fields(u,{pressure:[0,1000],meanC:[-273.14,50000],albedo:[0,.99],co2:[0,1e6],ch4:[0,1e6],tilt:[0,180],rotation:[.01,1e9],field:[0,1e5],water:[0,c.radius*300],deep:[0,100]})
  options.kind=choice(u.kind||'',['',...Object.keys(planetKinds)])
  options.life=choice(u.life||'',['','any',...Object.keys(lifeStages)])
  options.mix=choice(u.mix||'',['','oxygen','nitrogen','carbon','methane'])
  const seed=label(p.seed,60),model=planetModel(c,seed,options)
  b.planetProfile={...surveyFields212(model,c),seed,options,publish:false,context:JSON.stringify(c)}
  if(p.surface){
   const q=p.surface,pins={}
   for(let [key,pos] of Object.entries(q.pins||{})){
    const id=ids.get(key)
    if(!id||ref(id).parent!==b.id||!isSurface(ref(id)))continue
    pins[id]=[number(pos[0],-Math.PI,Math.PI),number(pos[1],-Math.PI/2,Math.PI/2)]
   }
   const plates=number(q.plates,5,28),years=number(q.years,0,250)
   check(Number.isInteger(plates)&&Number.isInteger(years))
   b.planetProfile.surface={version:2,pins,plates,years,seed:label(q.seed,60),palette:choice(q.palette||'',['',...Object.keys(flora212),...Object.keys(clouds212)])}
  }
 }
 return {system,bodies}
}
async function systemFile215(file){
 if(file.size>5e6)throw Error('System file exceeds 5 MB.')
 return readSystem215(JSON.parse(await file.text()))
}

const unitG=9.80665*3600**2/(AU*1000),master=null,noop=()=>{},pause=noop,unfollow=noop,resetTool=noop,toolbar=noop
const linkIds=e=>e.links||[],used=k=>reserved.has(k),locked=used,inside=(s,z)=>!!z.applies,outpost=x=>x.kind==='outpost',population=x=>x.population
const pair=x=>[x.id,x.name],surfaceHost=o=>['Planet','Moon','Dwarf planet','Asteroid'].includes(o?.type)
const isSurface=o=>!!o?.parent&&o.r===0&&['Habitat','Station'].includes(o.type)
const by=id=>P.systems[0]?.id===id?P.systems[0]:P.bodies.find(x=>x.id===id)
const worlds=id=>P.bodies.filter(x=>x.sys===id)
const emptyStudio=()=>({systems:[],bodies:[],time:0,ships:[],characters:[],events:[],signals:[],sectors:[]})
let P=emptyStudio(),results={},anchor='',selected='',focus='',target=0,zoom=1,panX=0,panY=0,hot=[],undoStack=[],redoStack=[]
const W=1400,H=850,skyLayer=document.createElement('canvas')
skyLayer.width=W;skyLayer.height=H;milkyWay(skyLayer.getContext('2d'))
function snapshot215(){return JSON.stringify(P)}
function edit(fn){
 const prev=snapshot215()
 try{fn()}catch(e){P=JSON.parse(prev);throw e}
 undoStack.push(prev);if(undoStack.length>30)undoStack.shift();redoStack=[];refresh215()
}
function rewind(src,dest){
 if(!src.length)return
 dest.push(snapshot215());P=JSON.parse(src.pop());openMap()
}
function openMap(){anchor='';selected=P.bodies.find(x=>x.type==='Planet')?.id||'';fit215();refresh215()}
function fit215(){zoom=1;panX=panY=0;layout()}
function layout(){
 const cv=$('orbits'),w=cv.clientWidth,h=cv.clientHeight
 if(!w||!h)return
 const dpi=Math.min(2,devicePixelRatio)
 if(cv.width!==Math.round(w*dpi)||cv.height!==Math.round(h*dpi)){cv.width=Math.round(w*dpi);cv.height=Math.round(h*dpi)}
 const g=cv.getContext('2d');g.setTransform(dpi,0,0,dpi,0,0);g.drawImage(skyLayer,0,0,w,h)
 hot=[]
 const star=P.systems[0]
 if(!star)return
 const root=by(anchor)||star,children=P.bodies.filter(x=>x.parent===anchor&&x.r>0)
 const radius=Math.max(children.length?.0000001:anchor?.005:climateBand(star.m).outer,...children.map(b=>b.r*(1+(b.ecc||0))))
 const z=zoom*.43*Math.min(w,h)/radius,cx=w/2+panX,cy=h/2+panY
 function circle(x,y,r,color){
  g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=color;g.fill()
 }
 if(!anchor){
  const band=climateBand(star.m)
  g.beginPath();g.arc(cx,cy,z*(band.inner+band.outer)/2,0,TAU)
  g.lineWidth=z*(band.outer-band.inner);g.strokeStyle='#69cc962b';g.stroke()
 }
 for(let b of children){
  const r=b.r*z,e=b.ecc||0,t=b.peri*R
  if(b.fixed||r>1e6||r<10)continue
  g.beginPath();g.ellipse(cx-e*r*Math.cos(t),cy+e*r*Math.sin(t),r,r*Math.sqrt(1-e*e),-t,0,TAU)
  g.strokeStyle=b.type==='Belt'?'#a78b604a':b.id===selected?'#f6b77a':'#b0ab8c69'
  g.lineWidth=b.type==='Belt'?Math.min(55,Math.max(5,r*.08)):1;g.stroke()
 }
 const color=anchor?'#d8be98':spectra[star.spectral][0]
 g.shadowColor=color;g.shadowBlur=22;circle(cx,cy,10,color);g.shadowBlur=0
 // Keep bodies on their true projections. The directory and Focus action
 // resolve objects too close to distinguish at the current scale.
 const labels=[],discs=[{x:cx,y:cy,r:11}]
 for(const b of children.sort((a,b)=>Number(b.id===selected)-Number(a.id===selected)||b.r-a.r)){
  if(b.type==='Belt')continue
  const v=orbitVector(b,P.time),x=cx+v.x*z,y=cy-v.y*z
  if(x<-10||y<-10||x>w+10||y>h+10)continue
  let r=b.envelope?8:b.type==='Planet'?5:3
  for(const q of discs)r=Math.min(r,Math.hypot(x-q.x,y-q.y)-q.r-1)
  if(r<1.7)continue
  const active=b.id===selected
  if(active){
   const halo=r
   r=Math.max(1.6,r-2.5)
   circle(x,y,halo+1,'#fcdd96');circle(x,y,halo-.4,'#13120f')
  }
  discs.push({x,y,r:active?r+3:r})
  hot.push({x,y,id:b.id})
  circle(x,y,r,b.type==='Gate'?'#ffb16b':b.envelope?'#dfa973':b.planetProfile?'#bcd695':'#d2cfc0')
  const name=b.name.startsWith(star.name+' ')?b.name.slice(star.name.length+1):b.name
  labels.push({x,y,r,name,active})
 }
 const used=[]
 g.font='13px system-ui'
 for(const {x,y,r,name,active} of labels){
  const width=g.measureText(name).width
  for(const [left,top] of [[x+r+7,y-8],[x-r-7-width,y-8],[x-width/2,y+r+5],[x-width/2,y-r-21]]){
   if(left<4||top<4||left+width>w-4||top+16>h-4)continue
   if(used.some(t=>Math.abs(t.top-top)<17&&left<t.left+t.width+6&&t.left<left+width+6))continue
   if(discs.some(q=>Math.abs(q.y-top-8)<q.r+8&&q.x>left-q.r-2&&q.x<left+width+q.r+2))continue
   used.push({left,top,width})
   g.strokeStyle='#100f0d';g.lineWidth=3;g.strokeText(name,left,top+12)
   g.fillStyle=active?'#ffdb91':'#e1dfd3';g.fillText(name,left,top+12)
   break
  }
 }
 const scale=100/z
 g.fillStyle='#dfdacc';g.fillRect(20,h-33,100,1);g.font='12px monospace';g.fillText(km(scale),20,h-14)
}
function refresh215(){
 if(embedded)send('ready',{changed:undoStack.length>0})
 const star=P.systems[0],o=by(selected)
 if(!by(anchor))anchor=''
 $('saveFile').disabled=$('revise').disabled=$('addPlanet').disabled=!star
 $('back').disabled=!undoStack.length;$('forward').disabled=!redoStack.length
 $('name').textContent=star?star.name:'System Studio'
 $('center').textContent=by(anchor)?.name||star?.name||'Star'
 $('days').value=+(P.time/24).toFixed(4)
 $('inspect').innerHTML=!star?'<h2>Build a star system</h2><p>Start a system or open a saved system file. Download your work before closing this tab.</p>'+button('New system','new') :
 (o?cap(o.surfaceKind||o.description||o.type)+'<h2>'+esc(o.name)+'</h2>'+
 (o.r?kv('Orbit',o.parent?num(o.r*AU,1)+' km':num(o.r,5)+' AU')+kv('Period',o.fixed?'Stationary':num(period(o),3)+' days'):'')+
 (surfaceHost(o)?kv('Mass',o.m?o.m+' M⊕':'Unknown')+kv('Radius',o.radiusKm?o.radiusKm+' km':'Unknown')+planetEntry(o):'')+
 row(...(o.r&&o.type!=='Belt'?[button('Focus','zoomBody',o.id)]:[]),button('Edit','edit',o.id),...(surfaceHost(o)?!o.parent?[button('View moons','center',o.id),button('+ Moon','moon',o.id)]:[]:[]),button('Remove','remove',o.id,'danger')):'')+
 '<hr>'+cap('System directory')+button(star.name+' · '+star.spectral+' star','center','')+
 kv('Habitable zone',zone(star.m))+kv('Residents',(star.population??0).toLocaleString())+
 '<input type="search" id="dirQuery" aria-label="Search system directory" placeholder="Find a body or site…"><div id="directory">'+directory215('')+'</div>'
 if(star){
  const input=$('dirQuery'),dir=$('directory')
  input.oninput=()=>{
   const q=input.value.trim().toLowerCase()
   if(!q){dir.innerHTML=directory215('');return}
   dir.innerHTML=P.bodies.filter(b=>[b.name,b.type,b.surfaceKind,by(b.parent)?.name].join(' ').toLowerCase().includes(q)).map(b=>
    '<div class="entry">'+button(b.name,'pick',b.id)+'<small>'+esc(b.surfaceKind||b.type)+' · '+esc(by(b.parent)?.name||star.name)+'</small></div>'
   ).join('')||'<small>No matching bodies or sites.</small>'
  }
  input.onkeydown=e=>{
   if(e.key==='Enter'&&input.value.trim()){e.preventDefault();dir.querySelector('button')?.click()}
   if(e.key==='Escape'&&input.value){e.preventDefault();input.value='';input.oninput()}
  }
 }
 layout()
}
function directory215(id){
 return P.bodies.filter(b=>b.parent===id).sort((a,b)=>a.r-b.r).map(b=>{
  const kids=P.bodies.filter(x=>x.parent===b.id)
  return '<div class="entry">'+button(b.name+(b.planetProfile?'  ◆':''),'pick',b.id,b.id===selected?'on':'')+'<small>'+esc(b.surfaceKind||b.description||b.type)+'</small></div>'+
  (kids.length?'<details '+(kids.some(x=>x.id===selected)?'open':'')+'><summary>'+kids.length+' satellites / sites</summary>'+directory215(b.id)+'</details>':'')
 }).join('')
}
function editBody215(o,parent=''){
 const star=P.systems[0],body=o||{type:parent?'Moon':'Planet',parent,m:parent?.01:1,r:parent?.002:1,a:0,period:0,radiusKm:parent?1700:6371,ecc:0,peri:0}
 const orbit=body.r>0,host=surfaceHost(body),factor=body.parent?AU:1
 dialog(o?'Edit body':'New '+body.type,input('Name','title215',o?.name||'','text','required maxlength="90"')+
 (host?cols(number('Earth masses','mass215',body.m,1e-12,1e7),number('Radius · km','size215',body.radiusKm,1,1e8)):'')+
 (orbit?cols(number(body.parent?'Distance · km':'Orbit · AU','dist215',body.r*factor,1e-9,1e10),number('Phase · °','phase215',body.a))+
 (body.type!=='Belt'?cols(number('Eccentricity','ecc215',body.ecc,0,.99),number('Periapsis · °','peri215',body.peri))+
 number('Period · days (0 for automatic)','period215',body.period,0,1e12)+'<label><input type="checkbox" id="fix215" '+(body.fixed?'checked':'')+'> Stationary</label>':''):'')+
 (host?'<p>After changing physical properties, review and save any existing survey.</p>':''),()=>{
 const name=field('title215')
 if(!name||P.bodies.some(b=>b!==o&&b.name.toLowerCase()===name.toLowerCase()))throw Error('Use a unique name.')
 const newBody={...body,name,id:o?.id||uid(),sys:star.id,gm:false,note:''}
 if(host)Object.assign(newBody,{m:val('mass215'),radiusKm:val('size215')})
 if(orbit){
  newBody.r=val('dist215')/factor;newBody.a=val('phase215')
  if(body.type!=='Belt')Object.assign(newBody,{fixed:$('fix215').checked,ecc:$('fix215').checked?0:val('ecc215'),peri:val('peri215'),period:val('period215')})
 }
 edit(()=>{if(o)Object.assign(o,newBody);else P.bodies.push(newBody);selected=newBody.id;anchor=newBody.parent})
 })
}
$('inspect').onclick=e=>{
 const b=e.target.closest('[data-act]');if(!b)return
 const id=b.dataset.id,o=by(id)
 switch(b.dataset.act){
 case 'new':generator({x:0,y:0});break
 case 'pick':
  selected=id;anchor=isSurface(o)?'':o.parent;fit215();refresh215()
  if(o.r&&o.type!=='Belt'&&!hot.some(x=>x.id===id))focus215(o)
  $('shelf').scrollTop=0;break
 case 'zoomBody':focus215(o);break
 case 'center':anchor=id;selected=id;fit215();refresh215();break
 case 'edit':if(embedded&&originals.has(o.id))return alert('Use Edit body in the main inspector for existing 3D orbits.');editBody215(o);break
 case 'moon':if(o.parent)return alert('Moons can only be added to primary bodies.');editBody215(null,id);break
 case 'planetLab':planetLab(o);break
 case 'globe':savedGlobe(o);break
 case 'remove':dialog('Remove '+o.name+'?','Includes its satellites and locations.',()=>{
  const ids=new Set([id])
  for(let i=0;i<3;i++)for(let x of P.bodies)if(ids.has(x.parent))ids.add(x.id)
  if(embedded&&[...ids].some(k=>reserved.has(k)||originals.has(k)))throw Error('Use the main Inspector to remove an existing body.');
  edit(()=>{P.bodies=P.bodies.filter(x=>!ids.has(x.id));selected='';anchor=''})
 },'Remove');break
 }
}
function pack215(){
 const s=P.systems[0]
 return {format:'starmap.system',version:1,system:{name:s.name,m:s.m,spectral:s.spectral,population:s.population,unsuitable:s.unsuitable,survey:s.survey},bodies:P.bodies.map(b=>{
  const {gm,note,planetProfile:p,...data}=b
  if(p)data.planetProfile={waterModel:p.waterModel||0,seed:p.seed,options:p.options,surface:p.surface}
  return data
 })}
}
on('saveFile',()=>{
 try{
  const raw=pack215();readSystem215(raw)
  const a=document.createElement('a');a.download=raw.system.name+'.system.json'
  a.href=URL.createObjectURL(new Blob([JSON.stringify(raw,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }catch(e){alert(e.message)}
})
on('openFile',()=>$('file215').click())
$('file215').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;e.target.value=''
 try{
  const {system,bodies}=await systemFile215(file)
  leaveGenerator();edit(()=>{P={...emptyStudio(),systems:[system],bodies}});openMap()
 }catch(e){alert(e.message)}
}
on('newSystem',()=>generator({x:0,y:0}))
on('revise',()=>generator({x:0,y:0},P.systems[0]))
on('addPlanet',()=>editBody215())
on('back',()=>rewind(undoStack,redoStack));on('forward',()=>rewind(redoStack,undoStack))
on('center',()=>{anchor=selected='';fit215();refresh215()})
on('fit215',fit215)
$('days').oninput=()=>{if($('days').checkValidity()){P.time=val('days')*24;layout()}}
const canvas215=$('orbits')
let drag215
canvas215.onpointerdown=e=>{canvas215.setPointerCapture(e.pointerId);drag215=[e.clientX,e.clientY,panX,panY]}
canvas215.onpointermove=e=>{if(drag215){panX=drag215[2]+e.clientX-drag215[0];panY=drag215[3]+e.clientY-drag215[1];layout()}}
canvas215.onpointerup=e=>{
 if(drag215&&Math.hypot(e.clientX-drag215[0],e.clientY-drag215[1])<5){
  const rect=canvas215.getBoundingClientRect()
  const hit=hot.map(x=>({...x,d:Math.hypot(e.clientX-rect.left-x.x,e.clientY-rect.top-x.y)})).sort((a,b)=>a.d-b.d)[0]
  if(hit?.d<16){selected=hit.id;refresh215();$('shelf').scrollTop=0}
 }
 drag215=null
}
canvas215.onpointercancel=()=>drag215=null
function focus215(o){
 anchor=o.parent
 const largest=Math.max(...P.bodies.filter(b=>b.parent===anchor&&b.r>0).map(b=>b.r*(1+(b.ecc||0))))
 const p=orbitVector(o,P.time)
 zoom=clamp(.68*largest/Math.hypot(p.x,p.y),.25,1e6);panX=panY=0
 layout()
}
function changeZoom215(f,x=0,y=0){
 const scale=clamp(zoom*f,.25,1e6)
 const k=scale/zoom
 panX+=(x-panX)*(1-k);panY+=(y-panY)*(1-k)
 zoom=scale;layout()
}
on('near215',()=>changeZoom215(1.65))
on('far215',()=>changeZoom215(1/1.65))
canvas215.onwheel=e=>{
 e.preventDefault()
 changeZoom215(Math.exp(-e.deltaY*.001),e.offsetX-canvas215.clientWidth/2,e.offsetY-canvas215.clientHeight/2)
}
window.onresize=layout
