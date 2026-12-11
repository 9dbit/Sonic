// Original screen-printed portrait. Both views share the same geometry and audio envelope.
export function portrait(canvas){
  const ctx=canvas.getContext('2d'); const fixed=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const paths=new Map();
  const shape=(color,d)=>{if(!paths.has(d))paths.set(d,new Path2D(d));ctx.fillStyle=color;ctx.fill(paths.get(d));};
  const oval=(x,y,rx,ry,color,angle=0)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();};
  const grain=document.createElement('canvas'); grain.width=grain.height=96;
  const gc=grain.getContext('2d'); let seed=41;for(let i=0;i<700;i++){seed=(seed*16807)%2147483647;const x=seed%96;seed=(seed*16807)%2147483647;gc.fillStyle=i%2?'#ffffff16':'#3b211317';gc.fillRect(x,seed%96,1,2);}
  const paper=ctx.createPattern(grain,'repeat');
  function draw(time,level=0){
    ctx.save();ctx.scale(canvas.width/640,canvas.height/700);
    ctx.fillStyle='#e8b292';ctx.fillRect(0,0,640,700);
    oval(449,123,103,103,'#f8d681');
    shape('#c6846b','M0 250 Q100 190 220 250T455 248 Q540 217 640 244V700H0Z');
    shape('#ae7869','M0 318 Q140 237 296 291T640 269V700H0Z');
    shape('#89957b','M0 326 Q176 284 369 337T640 304V700H0Z');
    shape('#526e62','M0 424 Q140 312 243 380T465 394Q564 348 640 362V700H0Z');
    shape('#34544a','M0 486 Q130 389 264 468T469 451Q560 416 640 433V700H0Z');
    ctx.save();ctx.translate(0,fixed?0:1.5*Math.sin(time/1300));
    shape('#302f32','M210 365 Q166 278 199 179Q216 91 313 90Q415 76 453 169Q470 216 455 293Q448 337 480 393Q405 457 203 449Q231 414 210 365Z');
    shape('#bd795e','M277 321 Q293 367 269 387L248 420Q315 469 385 402L359 378Q342 359 355 311Z');
    shape('#a15d4b','M278 335Q311 383 352 347L356 328Z');
    shape('#d99b79','M237 193Q256 147 331 147Q392 144 415 207L410 274Q402 323 365 348Q330 372 298 353Q261 331 244 297Q227 293 224 270Q218 250 235 247Z');
    shape('#352e31','M208 229Q204 162 243 128Q295 77 372 111Q445 137 443 245Q413 237 397 190Q360 206 321 172Q299 202 249 214L237 255Q219 245 208 229Z');
    shape('#524144','M230 172Q252 115 319 116Q275 122 245 162ZM336 120Q393 119 417 174Q383 135 336 120Z');
    const blink=!fixed && time%4600>4460;
    shape('#5c3a36','M259 232Q280 218 300 233Q277 227 259 236ZM349 232Q372 215 391 231Q370 224 349 236Z');
    for(const [x,y] of [[280,249],[370,246]]){
      oval(x,y,15,blink?1.5:5,'#643e37',-.04);
      if(!blink){oval(x,y,6,5.6,'#302e2d');oval(x+1.5,y-1.7,1.4,1.4,'#f5daa8');}
    }
    shape('#bb795e','M322 249Q320 272 312 281Q321 286 336 280Q328 290 307 284Z');
    oval(274,277,13,5,'#d58d75',.1);oval(378,274,13,5,'#d58d75',-.1);
    const mouth=Math.min(1,level*6);oval(326,309,18,2.2+mouth*6,'#884a44');
    shape('#b66a59','M310 310Q327 316 344 307Q331 322 310 310Z');
    oval(237,286,3.2,3.2,'#efcf87');oval(237,302,5,12,'#eac589');oval(410,292,4,10,'#f2cf91');
    shape('#efe2bb','M259 377Q278 403 319 410Q354 402 370 374Q423 387 447 413L492 574H164L195 439Q209 398 259 377Z');
    shape('#284d48','M246 382L301 418L278 474Q247 514 250 700H96Q137 489 166 431Q190 398 246 382ZM375 376Q427 389 468 423Q504 464 568 700H352Q347 542 326 461L311 419Z');
    shape('#3f6a5c','M241 386L268 406L225 459L243 471L185 569L204 471L193 455ZM380 384L350 409L397 467L380 481L454 576L401 474L414 461Z');
    shape('#ab5c46','M295 416L316 420L324 448L316 477L293 457Z');
    ctx.restore();
    shape('#34483b','M0 700V522Q48 464 87 462Q62 500 22 515Q71 497 108 514Q79 539 32 542Q80 546 107 574Q57 582 24 557Q62 600 63 640Z');
    shape('#425b47','M640 700V441Q613 409 583 407Q597 435 622 454Q591 429 560 438Q582 468 618 475Q574 459 549 479Q580 501 617 490Q581 514 578 542Q612 523 627 496Z');
    ctx.fillStyle=paper;ctx.fillRect(0,0,640,700);ctx.restore();
  }
  return draw;
}
