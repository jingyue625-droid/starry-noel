// Only user-selected images enter this browser store. No external uploads.
export function openStore(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('starry-noel-local',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('items',{keyPath:'id',autoIncrement:true});
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result;
      resolve((op,item)=>new Promise((ok,fail)=>{
        const t=db.transaction('items',op==='getAll'?'readonly':'readwrite');
        const s=t.objectStore('items');
        const query=op==='getAll'?s.getAll():s[op](item);
        t.oncomplete=()=>ok(query.result);
        t.onabort=()=>fail(t.error);
      }));
    };
  });
}

export async function preparePhoto(file){
  if(file.type.includes('svg'))throw Error('unsupported');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    const canvas=document.createElement('canvas');
    const k=Math.min(1,1920/Math.max(img.naturalWidth,img.naturalHeight));
    canvas.width=Math.max(1,Math.round(img.naturalWidth*k));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*k));
    const c=canvas.getContext('2d');
    c.fillStyle='#091b36';c.fillRect(0,0,canvas.width,canvas.height);
    c.imageSmoothingQuality='high';c.drawImage(img,0,0,canvas.width,canvas.height);
    const toBlob=()=>new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('conversion')),'image/jpeg',.91));
    const photo=await toBlob();
    const thumbSize=Math.min(1,390/Math.max(canvas.width,canvas.height));
    canvas.width=Math.max(1,Math.round(canvas.width*thumbSize));canvas.height=Math.max(1,Math.round(canvas.height*thumbSize));
    c.fillStyle='#091b36';c.fillRect(0,0,canvas.width,canvas.height);
    c.drawImage(img,0,0,canvas.width,canvas.height);
    const thumb=await toBlob();
    return {type:'photo',photo,thumb,note:'',date:''};
  }finally{URL.revokeObjectURL(url)}
}
