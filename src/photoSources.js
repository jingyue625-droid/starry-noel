export function groupPhotos(files){
  const groups=new Map([['',[]]]);
  for(const file of files){
    const parts=(file.webkitRelativePath||file.name).split('/');
    if(parts.some(p=>p.startsWith('.')||p.toLowerCase().endsWith('.photoslibrary')))continue;
    if(!/\.(jpe?g|png|webp|gif|avif|heic|heif|bmp|tiff?)$/i.test(file.name))continue;
    const folder=parts.slice(0,-1).join('/')||'所选照片';
    if(!groups.has(folder))groups.set(folder,[]);
    groups.get('').push(file);
    groups.get(folder).push(file);
  }
  return groups;
}

export function connectSources({count,add,finish,notice}){
  const $=id=>document.getElementById(id);
  const library=$('library'),upload=$('upload'),folder=$('folder');
  const status=$('result'),categories=$('category'),grid=$('candidates');
  const review=$('folderReview'),main=$('libraryHome');
  let groups,chosen=new Set(),urls=[],page=0;
  const perPage=24;
  const current=()=>groups.get(categories.value);
  folder.hidden=!('webkitdirectory' in $('folderFiles'));
  async function importBatch(files){
    if(upload.disabled||files?.length===0)return;
    const controls=[upload,folder];
    controls.forEach(b=>b.disabled=true);
    let added=0,errors=0,processed=0;
    const first=count();
    async function store(file,total){
      status.textContent='正在整理 '+(++processed)+' / '+total;
      try{
        if(!file)throw Error('Unavailable');
        await add(file);
        added++;
      }catch{errors++}
    }
    try{
      for(const file of files)await store(file,files.length);
    }finally{
      controls.forEach(b=>b.disabled=false);
    }
    let message='';
    if(processed){
      const persisted=finish(first,added);
      message='已添加 '+added+' 张。';
      if(errors)message+=errors+' 张未能保存，请检查格式、下载状态或剩余空间。'+
        '也可改用 JPG 或 PNG。';
      if(added&&!persisted)message+='仅本次可用。';
    }
    status.textContent=message;
    if(!library.open&&status.textContent)notice(status.textContent);
  }


  upload.onclick=()=>$('files').click();
  $('files').onchange=()=>{
    const files=Array.from($('files').files);
    $('files').value='';
    return importBatch(files);
  };
  library.ondragover=e=>{e.preventDefault();if(review.hidden)library.classList.add('drag')};
  library.ondragleave=()=>library.classList.remove('drag');
  library.ondrop=e=>{
    e.preventDefault();library.classList.remove('drag');
    if(review.hidden)importBatch(Array.from(e.dataTransfer.files));
  };

  function clearGrid(){
    grid.replaceChildren();
    urls.forEach(url=>URL.revokeObjectURL(url));urls=[];
  }
  function leave(){
    clearGrid();groups=null;chosen.clear();categories.replaceChildren();
    review.hidden=true;main.hidden=false;
  }
  function update(){
    const files=current();
    $('selection').textContent='已选 '+chosen.size+' 张';
    $('addChecked').disabled=!chosen.size;
    $('selectGroup').textContent=files.every(f=>chosen.has(f))?'取消此分类全选':'全选此分类';
    Array.from(grid.children).forEach((el,i)=>el.setAttribute('aria-pressed',chosen.has(files[page*perPage+i])));
  }
  function render(){
    clearGrid();
    const files=current(),pages=Math.ceil(files.length/perPage);
    $('folderPages').hidden=pages<2;
    $('earlier').disabled=page===0;$('later').disabled=page===pages-1;
    $('sheet').textContent=(page+1)+' / '+pages;
    for(const file of files.slice(page*perPage,(page+1)*perPage)){
      const el=document.createElement('button'),img=new Image();
      el.title=file.name;el.setAttribute('aria-label',file.name);
      img.alt=file.name;img.loading='lazy';img.decoding='async';
      img.src=URL.createObjectURL(file);urls.push(img.src);
      el.append(img);grid.append(el);
      el.onclick=()=>{if(chosen.has(file))chosen.delete(file);else chosen.add(file);update()};
    }
    grid.scrollTop=0;update();
  }
  folder.onclick=()=>$('folderFiles').click();
  $('folderFiles').onchange=()=>{
    groups=groupPhotos($('folderFiles').files);
    $('folderFiles').value='';
    if(!groups.get('').length){
      status.textContent='没有找到可选照片。请选择图片文件夹。';return;
    }
    status.textContent='';
    for(const [key,files] of groups){
      categories.add(new Option((key||'全部照片')+' · '+files.length+' 张',key));
    }
    main.hidden=true;review.hidden=false;page=0;render();
  };
  categories.onchange=()=>{page=0;render()};
  $('earlier').onclick=()=>{page--;render()};
  $('later').onclick=()=>{page++;render()};
  $('selectGroup').onclick=()=>{
    const files=current(),all=files.every(f=>chosen.has(f));
    for(const file of files)if(all)chosen.delete(file);else chosen.add(file);
    update();
  };
  $('leaveFolder').onclick=leave;
  library.addEventListener('close',leave);
  $('addChecked').onclick=()=>{
    const files=Array.from(chosen);leave();
    return importBatch(files);
  };
}
