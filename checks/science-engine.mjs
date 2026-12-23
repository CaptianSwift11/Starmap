// Run only the trusted, bundled Studio source without its canvas and UI.
// Survey files remain data passed to the same reader used by the UI.
import {webcrypto} from 'node:crypto'
export function referenceEngine(source){
 const split=source.indexOf('const W=1400')
 const pack=source.slice(source.indexOf('function pack215'),source.indexOf("on('saveFile'"))
 if(split<0||!pack)throw Error('Unexpected survey source layout.')
 return new Function('crypto',source.slice(0,split)+'\n'+pack+`
 const reserved=new Set(),embedded=false
 function edit(fn){fn()}
 function openMap(){}
 return {readSystem215,planetModel,biosphere,surveyRng,surfaceRaster,surfaceInputs,forecast213,palette212,solar214,surfaceArc214,
         climateBand,surveyState,planetContext,pack215,touchesBand,seasonRaster214,orbitalPhase216,climateAt216,
  make(i,custom={},star='',mass=0,mode=['field','colony','barren'][i%3]){
   const patterns=Object.keys(architectures)
   const settings={style:patterns[i%patterns.length],belts:'auto',moons:true,tune:{},rollStar:true,...custom}
   const model=populate({routes:i%3,settings},String(i),star,mode,mass)
   model.name='Benchmark';model.population=0
   surveyState(null).compose(model,true,String(i))
   placeGenerated({x:0,y:0},{model})
   return {model,file:JSON.parse(JSON.stringify(pack215()))}
  }
 }`)(webcrypto)
}
