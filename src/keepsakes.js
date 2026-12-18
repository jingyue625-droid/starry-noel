import {camera,orbit,target} from './nebula.js';
import {letters} from './letters.js';
import {connectSources} from './photoSources.js';
import {openStore,preparePhoto} from './memoryStore.js';
import {palmPointer,createGrab} from './grab.js';
import {chime} from './music.js';
const $=id=>document.getElementById(id);
const button=(cls,label)=>{
  const el=document.createElement('button');el.className=cls;
  el.setAttribute('aria-label',label);el.title=label;return el;
};
const img=(src,alt='')=>{const el=new Image();el.alt=alt;el.src=src;el.draggable=false;return el};
const pagesize=24;
const photoSlots=[[-.09,-.108],[.17,.14],[-.194,.257],[.089,-.008],[.209,.354],[-.015,.338]];
const wishSlots=[[.005,.137],[.005,-.24],[-.152,.04],[.10,.26]];
const wrap=(x,n)=>(x+n)%n;

export function createKeepsakes({state,ritual,notice,switchMode,dedicate,wind}){
  let items=[],db,page=0,mode=0,active,editing,fullURL,libraryOrigin=false;
  let cards=[],shown=false,hover=null,edge=0,edgeSince=0,blockUntil=0;
  let still=false,freeze=false,lastWave=-Infinity;
  const urls=new Map(),grab=createGrab(),reader=$('reader'),lib=$('library');
  const photos=()=>items.filter(a=>a.type==='photo');
  const wishes=()=>items.filter(a=>a.type==='wish').reverse();
  const sameKind=()=>active.type==='letter'?letters:active.type==='wish'?wishes():photos();
  const pages=()=>Math.ceil(photos().length/pagesize);
  const albumOpen=()=>mode===1;
  const getThumb=item=>{
    if(!urls.has(item.id))urls.set(item.id,URL.createObjectURL(item.thumb));
    return urls.get(item.id);
  };
  const ready=(async()=>{
    try{db=await openStore();items=await db('getAll')}
    catch{db=null;notice('浏览器存储不可用，本次新增内容仅在当前页面保留。',6500)}
    refresh();
  })();
  async function save(item){
    await ready;
    const id=db?await db('put',item):item.id??performance.now();
    const idx=items.findIndex(a=>a.id===id);
    item.id=id;
    if(idx===-1)items.push(item);else items[idx]=item;
    return item;
  }
  function failure(){notice('未能保存，请检查本机浏览器的存储空间。',4800)}
  function refresh(){
    const all=photos(),gifts=wishes(),latest=gifts[0];
    page=Math.max(0,Math.min(page,pages()-1));
    $('allWishes').hidden=!latest;
    $('letter').lastChild.textContent=$('write').lastChild.textContent=latest?'再许个愿':'许个愿';
    $('album').querySelector('span').textContent=all.length?'年度相册 · '+all.length:'年度相册';
    dedicate(latest?.name??(new URLSearchParams(location.search).get('name')||'').slice(0,12),latest?.publish?latest.words:'');
    $('baubles').replaceChildren();cards=[];
    function attach(item,slot,i,gift){
      const mail=item.type==='letter';
      const el=mail?button('bauble mail','拆开'+item.holiday+'祝福 · '+item.title)
        :button(gift?'bauble present':'bauble print',gift?'拆开心愿礼盒 '+(i+1):'查看照片 '+(page*pagesize+i+1));
      const pic=img(mail?'post.svg':gift?'gift.svg':getThumb(item));
      if(gift)pic.style.filter='hue-rotate('+[0,52,320,211][i]+'deg)';
      if(mail&&item.holiday==='新年')el.classList.add('midnight');
      el.append(pic);
      el.hidden=true;
      const card={el,item,slot,i,gift,mail,x:state.x,y:state.y};
      el.onpointerenter=e=>{if(e.pointerType==='mouse'&&albumOpen()&&!hover)still=true};
      el.onpointerleave=()=>{still=false};
      cards.push(card);el.onclick=()=>view(item);
      $('baubles').append(el);
    }
    gifts.slice(0,wishSlots.length).forEach((a,i)=>attach(a,wishSlots[i],i,true));
    all.slice(page*pagesize,page*pagesize+pagesize).forEach((a,i)=>attach(a,photoSlots[i],i,false));
    letters.forEach((a,i)=>attach(a,null,i,false));
    // Interleave the holiday envelopes and the photos across different latitudes.
    const order=cards.map((c,i)=>({c,key:((i+1)*.754877666)%1})).sort((a,b)=>a.key-b.key);
    order.forEach(({c},i)=>c.index=i);
    syncMode();
    $('thumbs').replaceChildren();
    all.forEach((a,i)=>{
      const el=button('thumbnail','打开照片 '+(i+1));el.append(img(getThumb(a)));
      el.onclick=()=>{lib.close();view(a,true)};$('thumbs').append(el);
    });
    $('upload').lastChild.textContent=all.length?'继续添加':'添加照片';
    $('browse').hidden=ritual.live;
  }
  function syncMode(){
    const visible=albumOpen()&&!ritual.live;
    document.body.classList.toggle('browsing',visible);
    $('albumNav').hidden=!visible;
    $('backPage').hidden=$('nextPage').hidden=pages()<2;
    $('albumHeading').textContent='星光来信'+(pages()>1?'  ·  '+(page+1)+' / '+pages():'');
    $('pickHelp').textContent=($('monitor').hidden?'挥手或拖动旋转 · 捏合或点击取出':'挥手旋转 · 捏合取出 · 握拳成树')+(pages()>1?' · 两侧停留翻页':'');
    still=false;grab.reset();
    clearHover();
  }
  function setMode(next){mode=next;syncMode()}
  function changePage(dir){
    if(pages()<2)return;
    page=wrap(page+dir,pages());refresh();chime();
  }
  $('backPage').onclick=()=>changePage(-1);$('nextPage').onclick=()=>changePage(1);
  function frame(){
    if(!cards.length)return;
    const {x,y,w,h,angle,scale:z,time:t,cloud,love}=state;
    if(ritual.live){shown=false;return}
    if(!shown){shown=true;syncMode()}
    const eye=camera(state),spread=cloud*cloud*(3-2*cloud);
    const unit=Math.min(w,h);
    for(const card of cards){
      const {i,el,gift,slot,mail,index}=card;
      const a=i*1.32+(gift?0:2.5),b=angle+a;
      const tx=x+z*((slot?.[0]||0)+.009*Math.sin(b));
      const ty=y+z*((slot?.[1]||0)+.008*Math.sin(t*.9+a));
      const pos=orbit(index,cards.length,t,eye);
      const visibility=Math.max(0,Math.min(1,slot?1-love:spread));
      el.hidden=visibility<.018;
      if(el.hidden){card.selectable=false;continue}
      card.depth=pos.depth;
      const near=(1+pos.depth)*.5;
      const alpha=Math.min(1,.49+.68*near);
      el.style.opacity=visibility*(1+(alpha-1)*spread);
      el.style.pointerEvents=visibility>.6?'auto':'none';
      el.tabIndex=visibility>.6?0:-1;
      card.selectable=visibility>.6;
      const small=slot?Math.max(29,z*(gift?.105:.093))*(1+.06*Math.cos(b)):0;
      const flight=Math.sin(Math.PI*spread)*.118*z;
      card.x=tx+(pos.x-tx)*spread+flight*Math.cos(a+spread*2);
      card.y=ty+(pos.y-ty)*spread+flight*Math.sin(a+spread*2);
      const orbSize=Math.max(28,Math.min(52,unit*.062))*(mail?.90:gift?.96:1.13)*pos.perspective*(.69+.56*near);
      card.size=small+(orbSize-small)*spread;
      const tilt=(gift?5*Math.sin(t*1.4+i):((i%2?1:-1)*8+2*Math.sin(t*.75+a)))+spread*9*Math.sin(index*8+t*.52);
      el.style.width=card.size+'px';
      el.style.zIndex=10+Math.round((pos.depth+1)*100);
      el.style.translate=card.x+'px '+card.y+'px';
      const yaw=spread*26*Math.sin(eye.yaw+index*2.4);
      el.style.transform='translate(-50%,-50%) perspective(280px) rotate('+tilt+'deg) rotateY('+yaw+'deg)';
    }
  }
  function editWish(item){
    editing=item;
    $('name').value=item?.name??(new URLSearchParams(location.search).get('name')||'').slice(0,12);
    $('words').value=item?.words||'';$('public').checked=item?.publish||false;
    $('wishTitle').textContent=item?'编辑心愿':'许个愿';
    $('allWishes').hidden=!!item||!wishes().length;
    $('editor').showModal();
  }
  $('letter').onclick=$('write').onclick=()=>editWish(null);
  $('allWishes').onclick=()=>{$('editor').close();view(wishes()[0])};
  $('wish').onsubmit=async e=>{
    e.preventDefault();
    const name=$('name').value.trim(),words=$('words').value.trim();
    if(!words){$('words').value='';$('words').reportValidity();return}
    const b=e.submitter;if(b)b.disabled=true;
    try{
      await save({...editing,type:'wish',name,words,publish:$('public').checked});
      $('editor').close();if(!ritual.live&&mode!==0)switchMode(0);
      refresh();chime();
      notice(ritual.live?'心愿已装进礼盒，树亮起后就能拆开':'点树上的礼盒，读一读心愿');
    }catch{$('editor').close();failure()}finally{if(b)b.disabled=false}
  };
  $('album').onclick=()=>{refresh();lib.showModal()};
  connectSources({
    notice,
    count:()=>photos().length,
    add:async file=>save(await preparePhoto(file)),
    finish(first,added){
      if(added)page=Math.floor(first/pagesize);
      refresh();
      return !!db;
    }
  });
  $('browse').onclick=()=>{lib.close();switchMode(1)};
  function view(item,fromLibrary=false){
    active=item;libraryOrigin=fromLibrary;
    clearHover();grab.reset();blockUntil=performance.now()+480;
    const mail=item.type==='letter',gift=item.type==='wish'||mail;
    reader.classList.toggle('isMail',mail);
    reader.classList.toggle('newYear',mail&&item.holiday==='新年');
    $('actions').hidden=mail;
    if(fullURL)URL.revokeObjectURL(fullURL);fullURL=null;
    reader.classList.toggle('isGift',gift);$('large').hidden=gift;
    if(!gift){fullURL=URL.createObjectURL(item.photo);$('large').src=fullURL}
    else $('large').removeAttribute('src');
    $('moment').textContent=mail?(item.holiday==='新年'?'Happy New Year':'Merry Christmas'):gift?'星 雪 心 愿':(item.date||'').replaceAll('-',' · ');
    $('recipient').textContent=mail?item.title:gift?(item.name?'To '+item.name:'致未来的我'):'';
    $('story').textContent=gift?item.words:item.note;
    const list=sameKind(),n=list.indexOf(item);
    $('number').textContent=(n+1)+'  /  '+list.length;
    $('prev').hidden=$('next').hidden=list.length<2;
    $('releaseHint').hidden=ritual.live||$('monitor').hidden;
    if(!reader.open)reader.showModal();
    $('paper').getAnimations().forEach(a=>a.cancel());
    const source=albumOpen()&&!fromLibrary&&cards.find(c=>c.item===item);
    const from=source?'translate('+(source.x-state.w*.5)+'px,'+(source.y-state.h*.5)+'px) scale(.08) rotate(-9deg)':'scale(.68) rotate(-6deg)';
    $('paper').animate([{opacity:.16,transform:from},{opacity:1,transform:'translate(0,0) scale(1) rotate(0)'}],{duration:490,easing:'cubic-bezier(.2,.8,.2,1)'});
    chime();
  }
  function advance(dir){
    const group=sameKind();
    view(group[wrap(group.indexOf(active)+dir,group.length)],libraryOrigin);
  }
  $('prev').onclick=()=>advance(-1);$('next').onclick=()=>advance(1);
  reader.onkeydown=e=>{if(e.key==='ArrowRight')advance(1);if(e.key==='ArrowLeft')advance(-1)};
  reader.onclose=()=>{
    if(fullURL)URL.revokeObjectURL(fullURL);fullURL=null;
    grab.reset();blockUntil=performance.now()+540;
    if(libraryOrigin&&!document.querySelector('dialog[open]'))lib.showModal();
  };
  $('edit').onclick=()=>{
    libraryOrigin=false;reader.close();
    if(active.type==='wish')editWish(active);
    else{$('date').value=active.date;$('note').value=active.note;$('caption').showModal()}
  };
  $('record').onsubmit=async e=>{
    e.preventDefault();
    try{
      const next=await save({...active,date:$('date').value,note:$('note').value.trim()});
      $('caption').close();refresh();view(next,ritual.live);
    }catch{$('caption').close();failure()}
  };
  $('remove').onclick=()=>{
    $('ask').textContent=active.type==='wish'?'移除这个心愿？':'移除这张照片？';
    $('confirm').showModal();
  };
  $('cancel').onclick=()=>$('confirm').close();
  $('yes').onclick=async()=>{
    try{
      if(db)await db('delete',active.id);
      items=items.filter(a=>a.id!==active.id);
      if(urls.has(active.id)){URL.revokeObjectURL(urls.get(active.id));urls.delete(active.id)}
      $('confirm').close();reader.close();refresh();
    }catch{$('confirm').close();reader.close();failure()}
  };
  function clearHover(){
    hover?.el.classList.remove('aim');hover=null;$('pointerStar').hidden=true;edge=0;freeze=false;wind?.release();
  }
  function gesture(list,t){
    if($('confirm').open||!reader.open&&document.querySelector('dialog[open]')){
      clearHover();grab.reset();return true;
    }
    const h=list.length===1?list[0]:null;
    if(list.length>1||(!reader.open&&!albumOpen())){
      grab.reset();clearHover();return reader.open;
    }
    const command=grab.step(h,t,reader.open,t>blockUntil&&(reader.open||state.cloud>=.6));
    if(h?.fist){
      clearHover();
      $('pose').textContent='握拳 · 收回星光';
      if(command==='tree'){
        if(reader.open){libraryOrigin=false;reader.close()}
        switchMode(0);
      }
      return true;
    }
    if(reader.open){
      if(command==='release'){libraryOrigin=false;reader.close()}
      return true;
    }
    if(!h||state.cloud<.6){
      clearHover();return false;
    }
    const {x,y}=palmPointer(h,state.w,state.h);
    const cursor=$('pointerStar');
    cursor.hidden=false;cursor.style.left=x+'px';cursor.style.top=y+'px';
    still=false;
    const fast=h.open&&wind?.sweep(h,t);
    if(fast)lastWave=t;
    if(!h.open)wind?.release();
    const side=pages()>1&&h.open?(x<state.w*.07?-1:x>state.w*.93?1:0):0;
    if(side!==edge){edge=side;edgeSince=t}
    if(edge&&t-edgeSince>1100){changePage(edge);return true}
    if(!h.pinch||!hover){
      const selected=target(cards,x,y,hover);
      if(selected!==hover){hover?.el.classList.remove('aim');hover=selected;hover?.el.classList.add('aim')}
    }
    freeze=h.pinch;
    if(hover){
      cursor.style.setProperty('--len',Math.hypot(hover.x-x,hover.y-y)+'px');
      cursor.style.setProperty('--dir',Math.atan2(hover.y-y,hover.x-x)+'rad');
    }
    if(command==='grab'&&hover&&t>blockUntil)view(hover.item);
    const label=hover?.mail?hover.item.holiday+'来信':hover?.gift?'心愿礼盒':'照片';
    $('pose').textContent=edge?'停留翻页':h.pinch?'抓取'+label:t-lastWave<250?'星云旋转中':'捏合取出'+label;
    return true;
  }
  return {frame,setMode,gesture,get paused(){return freeze||still||!!document.querySelector('dialog[open]')},reset(){setMode(0);page=0;refresh();grab.reset()},clearHover};
}
