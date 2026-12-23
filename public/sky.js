// A deterministic, cached galactic band with a branching dust lane.
export function milkyWay(ctx,W,H){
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
