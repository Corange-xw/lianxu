(function(global){
  'use strict';
  const T = globalThis.LianxuT;
  const A=global.LianxuPolicyAssets,S=global.LianxuStorage;
  const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const field=(label,name,value='')=>'<label class="p-field"><span>'+label+'</span><input name="'+name+'" aria-label="'+label+'" value="'+esc(value)+'" maxlength="'+(name==='game'?100:name==='category'?400:160)+'"></label>';
  const button=(text,action,extra='',cls='')=>'<button type="button" class="p-button '+cls+'" data-asset="'+action+'" '+extra+'>'+text+'</button>';
  function create(ctx){
    const bindings=new WeakMap();let savedFilter={game:'',category:'',search:'',deleted:false};
    function hydrate(container){container.querySelectorAll('img[data-icon-media]').forEach(img=>S.mediaURL(img.dataset.iconMedia).then(url=>{if(img.isConnected)img.src=url;}).catch(()=>{img.alt=T('图片读取失败');}));}
    function render(container,options={}){
      const previous=bindings.get(container);if(previous)previous.abort();const controller=new AbortController();bindings.set(container,controller);
      const filter=options.pick?{game:'',category:'',search:'',deleted:false}:{...savedFilter};let page=0,importing=false;
      if(filter.game&&!ctx.getState().policyIcons.some(i=>!i.deletedAt&&i.game===filter.game))filter.game='';
      if(filter.category&&!A.categories(ctx.getState().policyIcons,filter.game).includes(filter.category))filter.category='';
      const games=()=>[...new Set(ctx.getState().policyIcons.filter(i=>!!i.deletedAt===filter.deleted).map(i=>i.game))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
      const selectOptions=(items,value,empty)=>'<option value="">'+empty+'</option>'+items.map(v=>'<option value="'+esc(v)+'" '+(value===v?'selected':'')+'>'+esc(v)+'</option>').join('');
      const searchBox=T`<label class="p-icon-search"><span>搜索图标</span><input type="search" aria-label="搜索图标" placeholder="${options.pick?T('搜索名称、游戏或分组'):T('名称、游戏或分组，支持多个关键词')}" maxlength="200" autocomplete="off" enterkeyhint="search" value="${esc(filter.search)}"></label>`;
      const filters=T`<label><span>游戏</span><select aria-label="图标游戏" data-icon-filter="game">${selectOptions(games(),filter.game,T('所有游戏'))}</select></label><label><span>分组</span><select aria-label="图标分类" data-icon-filter="category"></select></label>`;
      const statusLine='<div class="p-icon-library-status" role="status" aria-live="polite"></div>';
      const groupsLine=T('<div class="p-icon-groups" aria-label="游戏内分组"></div>');
      const pageButtons='<div class="p-icon-pagination"></div>';
      const gridHtml='<div class="p-icon-grid"></div>';
      const galleryHeader=T`<div class="p-section-heading"><h2>我的图标库</h2><div class="p-inline-actions">${button(T('添加图片'),'import-images')}${button(T('导入图标包'),'import','','primary')}</div></div>`;
      const importInputs='<input type="file" class="p-icon-file" accept=".zip,application/zip,application/x-zip-compressed" hidden><input type="file" class="p-loose-icon-file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden>';
      container.innerHTML='<section class="p-icons-page'+(options.pick?' is-picker':'')+'">'+(options.pick?'':galleryHeader)+'<div class="p-icon-filters">'+(options.pick?searchBox+filters:filters+searchBox)+'</div>'+groupsLine+(options.pick?gridHtml+'<div class="p-picker-footer">'+statusLine+pageButtons+'</div>':statusLine+gridHtml+pageButtons+importInputs)+'</section>';
      const category=container.querySelector('[data-icon-filter=category]'),status=container.querySelector('.p-icon-library-status'),grid=container.querySelector('.p-icon-grid'),pagination=container.querySelector('.p-icon-pagination');
      const updateCategories=()=>{category.innerHTML=selectOptions(A.categories(ctx.getState().policyIcons,filter.game),filter.category,T('所有分组'));};
      const groups=container.querySelector('.p-icon-groups');
      function drawGroups(){
        const icons=A.filter(ctx.getState().policyIcons,{game:filter.game}),prefix=filter.category?filter.category+'/':'',names=new Set();
        icons.forEach(i=>{if(i.category.startsWith(prefix)){const next=i.category.slice(prefix.length).split('/')[0];if(next)names.add(prefix+next);}});
        groups.innerHTML=(filter.category?button(T('上一级分组'),'group','data-category="'+esc(filter.category.split('/').slice(0,-1).join('/'))+'"'):'')+[...names].sort((a,b)=>a.localeCompare(b,'zh-CN')).map(path=>button(esc(path.split('/').pop())+' <small>'+A.filter(icons,{category:path}).length+'</small>','group','data-category="'+esc(path)+'"')).join('');
        groups.hidden=!groups.innerHTML;
      }
      function draw(){
        if(!options.pick)savedFilter={...filter};const all=A.filter(ctx.getState().policyIcons,filter),size=60;page=Math.max(0,Math.min(page,Math.ceil(all.length/size)-1));
        status.textContent=T`${(filter.search.trim()?T('找到 '):'')+all.length}张图标${filter.deleted?T(' · 选择后可恢复'):''}`;
        grid.innerHTML=all.slice(page*size,(page+1)*size).map(i=>'<article class="p-icon-tile"><button type="button" data-asset="'+(options.pick?'pick':'details')+'" data-id="'+i.id+'" aria-label="'+(options.pick?T('选择'):T('编辑'))+esc(i.name)+'"><img data-icon-media="'+i.mediaId+'" alt="'+esc(i.name)+'" decoding="async"><strong>'+esc(i.name)+'</strong><small>'+esc(i.game)+' · '+esc(i.category)+'</small></button>'+(options.pick?'':button(filter.deleted?T('恢复'):T('管理'),filter.deleted?'restore':'details','data-id="'+i.id+'"'))+'</article>').join('')||'<div class="p-empty-list">'+(options.pick?T('暂无匹配图标。可先到“图库”导入图片。'):filter.deleted?T('这里会保留从图库删除的图标。'):T('导入ZIP图标包或选择多张图片，建立自己的游戏图标库。'))+'</div>';
        pagination.innerHTML=all.length>size?button(T('上一页'),'prev',page===0?'disabled':'')+'<span>'+(page+1)+' / '+Math.ceil(all.length/size)+'</span>'+button(T('下一页'),'next',(page+1)*size>=all.length?'disabled':''):'';
        if(options.pick)grid.scrollTop=0;
        hydrate(grid);drawGroups();
      }
      async function importImages(files,defaults){
        status.textContent=T('正在读取图标包目录，请稍候…');await new Promise(resolve=>requestAnimationFrame(resolve));
        const inputs=[];for(const file of files){if(/\.zip$/i.test(file.name)){inputs.push(...await A.openZip(file,defaults));}else{const item=A.classify(file.webkitRelativePath||file.name,defaults);if(item)inputs.push({...item,file});}}
        if(!inputs.length)throw new Error(T('请选择ZIP图标包或PNG、JPEG、WebP、GIF图片'));if(inputs.length>3000)throw new Error(T('单次最多导入3000张图片'));
        const icons=[],media=[];let index=0;
        for(const item of inputs){status.textContent=T`正在导入 ${++index} / ${inputs.length}（${Math.round(index/inputs.length*100)}%）：${item.name}`;const file=item.file||new File([await item.read()],item.parts[item.parts.length-1],{type:item.mime});const image=await S.addImage(file,{icon:true});media.push(image);icons.push({name:item.name,game:item.game,category:item.category,mediaId:image.id});if(index%4===0)await new Promise(resolve=>setTimeout(resolve,0));}
        const before=ctx.getState().policyIcons.length;status.textContent=T('图片已处理完，正在保存分组…');await ctx.commit({type:'policy_icon_import',icons,media},false);const count=ctx.getState().policyIcons.length-before;ctx.toast(T`已导入${count}张图标${count<inputs.length?T('，相同图标已跳过'):''}`);filter.deleted=false;filter.game=inputs[0].game;filter.category='';filter.search='';savedFilter={...filter};if(status.isConnected&&container.contains(status))render(container,options);
      }
      container.addEventListener('click',async e=>{
        const b=e.target.closest('[data-asset]');if(!b)return;e.preventDefault();e.stopPropagation();const icon=ctx.getState().policyIcons.find(i=>i.id===b.dataset.id);
        try{
          if(b.dataset.asset==='pick'){if(icon&&options.pick)await options.pick(icon);}
          else if(b.dataset.asset==='import'&&!importing){
            const input=container.querySelector('.p-icon-file');input.click();
          }
          else if(b.dataset.asset==='import-images'&&!importing){
            ctx.form(T('添加散装图片'),T`<p class="p-small">ZIP图标包会直接按文件夹分组，无需填写。单独添加图片时，可在这里指定游戏和分组。图片会缩小到512像素以内，保留透明背景；原文件不变。</p>${field(T('游戏名称'),'game',filter.game||T('我的图库'))}${field(T('放进哪个分组'),'category',filter.category||T('未分类'))}`,T('选择图片'),async d=>{ctx.closeDialog();const input=container.querySelector('.p-loose-icon-file');input.dataset.game=d.game.trim()||T('我的图库');input.dataset.category=d.category.trim()||T('未分类');input.click();},'dialog');
          }
          else if(b.dataset.asset==='group'){filter.category=b.dataset.category;page=0;updateCategories();draw();}
          else if(b.dataset.asset==='prev'||b.dataset.asset==='next'){page+=b.dataset.asset==='prev'?-1:1;draw();}
          else if(b.dataset.asset==='details'&&icon){
            ctx.form(T('整理图标'),T`${field(T('图标名称'),'name',icon.name)+field(T('游戏名称'),'game',icon.game)+field(T('分类路径'),'category',icon.category)}<p class="p-small">分类可以写成“卡牌/角色名称”。</p><div class="p-inline-actions">${button(T('调整整个分类'),'category-edit','data-id="'+icon.id+'"')}${button(T('删除图标'),'delete','data-id="'+icon.id+'"')}</div>`,T('保存图标'),async d=>{await ctx.commit({type:'policy_icon_edit',id:icon.id,patch:{name:d.name.trim(),game:d.game.trim(),category:d.category.trim()}},false);ctx.closeDialog();render(container,options);},'dialog');
            const modal=document.querySelector('#dialog');modal.querySelector('[data-asset=delete]').addEventListener('click',()=>ctx.form(T('删除图标'),T`<p><strong>${esc(icon.name)}</strong></p><p>从图库中永久移除，此操作无法撤销。已用于国策的图片保留。</p>`,T('确认删除'),async()=>{await ctx.commit({type:'policy_icon_delete',id:icon.id},false);ctx.closeDialog();render(container,options);ctx.toast(T('图标已删除'));},'dialog'));
            modal.querySelector('[data-asset=category-edit]').addEventListener('click',()=>ctx.form(T('调整整个分类'),field(T('游戏名称'),'game',icon.game)+field(T('分类路径'),'category',icon.category),T('保存整个分类'),async d=>{await ctx.commit({type:'policy_icon_category',game:icon.game,category:icon.category,newGame:d.game.trim(),newCategory:d.category.trim()},false);ctx.closeDialog();filter.game='';filter.category='';savedFilter={...filter};render(container,options);},'dialog'));
          }
        }catch(error){ctx.toast(error.message);}
      },{signal:controller.signal});
      container.addEventListener('change',async e=>{
        if(e.target.matches('[data-icon-filter]')){filter[e.target.dataset.iconFilter]=e.target.value;page=0;if(e.target.dataset.iconFilter==='game'){filter.category='';updateCategories();}draw();}
        else if(e.target.matches('.p-icon-file,.p-loose-icon-file')){const files=[...e.target.files],defaults={game:e.target.dataset.game,category:e.target.dataset.category};e.target.value='';if(!files.length||importing)return;importing=true;container.setAttribute('aria-busy','true');container.querySelectorAll('select,input,button').forEach(b=>b.disabled=true);try{await importImages(files,defaults);}catch(error){status.textContent=T`导入未完成：${error.message}`;ctx.toast(error.message);}finally{importing=false;container.removeAttribute('aria-busy');if(bindings.get(container)===controller)container.querySelectorAll('select,input,button').forEach(b=>b.disabled=false);}}
      },{signal:controller.signal});
      container.addEventListener('input',e=>{if(e.target.matches('.p-icon-search input')){filter.search=e.target.value;page=0;draw();}},{signal:controller.signal});
      updateCategories();draw();
    }
    function openPicker(pick){
      if(document.getElementById('policy-icon-dialog'))return;
      // A separate modal keeps the new-policy form, including its file input, alive.
      const previousFocus=document.activeElement;
      const dialog=document.createElement('dialog');
      dialog.id='policy-icon-dialog';
      dialog.className='wide';
      dialog.setAttribute('aria-labelledby','policy-icon-picker-title');
      dialog.innerHTML=T('<div class="dialog-header"><h2 id="policy-icon-picker-title">从图标库选择</h2><button type="button" class="icon-button" aria-label="关闭图标选择" autofocus><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg></button></div><div id="policy-icon-picker" class="dialog-body"></div>');
      dialog.querySelector('.icon-button').addEventListener('click',()=>dialog.close());
      dialog.addEventListener('close',()=>{
        dialog.remove();
        if(previousFocus&&previousFocus.isConnected)previousFocus.focus({preventScroll:true});
      },{once:true});
      const body=dialog.querySelector('.dialog-body');
      let selecting=false;
      render(body,{pick:async icon=>{
        if(selecting||!dialog.open)return;
        selecting=true;
        try{await pick(icon);if(dialog.open)dialog.close();}
        catch(error){body.querySelector('.p-icon-library-status').textContent=error.message;}
        finally{selecting=false;}
      }});
      document.body.append(dialog);
      dialog.showModal();
    }
    return {render,openPicker};
  }
  global.LianxuPolicyIcons={create};
})(typeof globalThis==='object'?globalThis:this);
