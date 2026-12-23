const outpost=s=>s.kind==="outpost"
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
export {spectral,sampleStar,climateBand,spectra,luminosity}
