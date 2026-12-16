(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./vendor/fflate.min.js'));
  else root.LianxuPolicyAssets=factory(root.fflate);
})(typeof globalThis==='object'?globalThis:this,function(zip){
  'use strict';
  const T = globalThis.LianxuT || require('./i18n.js');
  const MIME={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif'};
  const need=(ok,message)=>{if(!ok)throw new Error(message);};
  function imagePath(path){
    need(typeof path==='string'&&path.length<=1200,T('图片路径过长'));
    const normalized=path.replace(/\\/g,'/');
    need(!normalized.startsWith('/')&&!/^[a-z]:/i.test(normalized),T('压缩包不能包含绝对路径'));
    const parts=normalized.split('/').filter(Boolean);
    need(parts.every(p=>p!=='.'&&p!=='..'&&!p.includes('\0')),T('压缩包图片路径无效'));
    if(!parts.length||parts.some(p=>p==='__MACOSX'||p.startsWith('._')))return null;
    const file=parts[parts.length-1],ext=file.includes('.')?file.split('.').pop().toLowerCase():'';
    return MIME[ext]?{path:parts.join('/'),parts,mime:MIME[ext],name:file.slice(0,-ext.length-1).slice(0,160)}:null;
  }
  function classify(path,options={}){
    const item=imagePath(path);if(!item)return null;
    const parts=item.parts.slice();if(parts.length>3&&/^(图标库|图库|icons?|assets?)$/i.test(parts[0]))parts.shift();
    let game=options.game||T('我的图库'),category=options.category||T('未分类');
    if(parts.length>=3){game=parts[0];category=parts.slice(1,-1).join('/');}
    else if(parts.length===2)category=parts[0];
    need(game.length<=100&&category.length<=400,T('游戏或分类名称过长'));
    return {...item,game,category};
  }
  const crcTable=Uint32Array.from({length:256},(_,v)=>{for(let k=0;k<8;k++)v=v&1?0xedb88320^(v>>>1):v>>>1;return v>>>0;});
  function crc32(bytes){let v=0xffffffff;for(const b of bytes)v=crcTable[(v^b)&255]^(v>>>8);return (v^0xffffffff)>>>0;}
  function zipName(raw,flags,extra){
    // Modern ZIPs use UTF-8. Older Chinese Windows archives commonly use GBK.
    if(!(flags&2048)&&extra){const d=new DataView(extra.buffer,extra.byteOffset,extra.byteLength);for(let p=0;p+4<=extra.length;){const tag=d.getUint16(p,true),len=d.getUint16(p+2,true);p+=4;need(p+len<=extra.length,T('ZIP附加信息不完整'));if(tag===0x7075&&len>=5&&extra[p]===1&&d.getUint32(p+1,true)===crc32(raw))return new TextDecoder('utf-8',{fatal:true}).decode(extra.subarray(p+5,p+len));p+=len;}}
    try{return new TextDecoder('utf-8',{fatal:true}).decode(raw);}catch(error){need(!(flags&2048),T('ZIP中的UTF-8文件名损坏'));return new TextDecoder('gb18030',{fatal:true}).decode(raw);}
  }
  async function openZip(file,options={}){
    need(file&&file.size>0&&file.size<=512*1024*1024,T('请选择512MB以内的ZIP图标包'));
    // Read only the directory and one image at a time; never inflate a whole game pack in RAM.
    const read=async(start,end)=>{need(start>=0&&end>=start&&end<=file.size,T('ZIP文件不完整'));return new Uint8Array(await file.slice(start,end).arrayBuffer());};
    const tail=await read(Math.max(0,file.size-65557),file.size),td=new DataView(tail.buffer);let e=-1;
    for(let p=tail.length-22;p>=0;p--)if(td.getUint32(p,true)===0x06054b50&&p+22+td.getUint16(p+20,true)===tail.length){e=p;break;}
    need(e>=0,T('这不是完整的ZIP文件'));need(td.getUint16(e+4,true)===0&&td.getUint16(e+6,true)===0,T('暂不支持分卷ZIP，请使用普通ZIP'));
    const count=td.getUint16(e+10,true),size=td.getUint32(e+12,true),offset=td.getUint32(e+16,true);
    need(count!==65535&&size!==0xffffffff&&offset!==0xffffffff,T('请使用普通ZIP，而不是ZIP64'));need(count<=12000&&size<=8*1024*1024,T('ZIP目录过大'));
    need(offset+size<=file.size-tail.length+e,T('ZIP目录位置无效'));
    const directory=await read(offset,offset+size),d=new DataView(directory.buffer),rows=[];let p=0,total=0;const paths=new Set();
    const fallback={...options,game:options.game||String(file.name||T('我的图库')).replace(/\.zip$/i,'').slice(0,100)};
    for(let index=0;index<count;index++){
      need(p+46<=directory.length&&d.getUint32(p,true)===0x02014b50,T('ZIP目录损坏'));
      const flags=d.getUint16(p+8,true),method=d.getUint16(p+10,true),crc=d.getUint32(p+16,true),packed=d.getUint32(p+20,true),original=d.getUint32(p+24,true),nl=d.getUint16(p+28,true),el=d.getUint16(p+30,true),cl=d.getUint16(p+32,true),local=d.getUint32(p+42,true);
      need(p+46+nl+el+cl<=directory.length,T('ZIP文件名不完整'));
      const path=zipName(directory.subarray(p+46,p+46+nl),flags,directory.subarray(p+46+nl,p+46+nl+el));p+=46+nl+el+cl;
      const item=classify(path,fallback);if(!item)continue;
      need(!paths.has(item.path),T`ZIP包含重复图片路径：${item.path}`);paths.add(item.path);
      need(!(flags&1),T('请先去掉ZIP的密码'));need(method===0||method===8,T('ZIP压缩方式不支持，请使用标准ZIP'));need(original>0&&original<=25*1024*1024,T('图标包中有空图片或超过25MB的图片'));
      total+=original;need(rows.length<3000&&total<=768*1024*1024,T('单次最多3000张图片，解压后不超过768MB'));need(local+30+packed<=offset,T('ZIP图片位置无效'));
      rows.push({...item,size:original,read:async()=>{
        const header=await read(local,local+30),h=new DataView(header.buffer);need(h.getUint32(0,true)===0x04034b50,T('ZIP图片头损坏'));
        const start=local+30+h.getUint16(26,true)+h.getUint16(28,true);need(start+packed<=offset,T('ZIP图片数据不完整'));
        const compressed=await read(start,start+packed),bytes=method===0?compressed:zip.inflateSync(compressed,{out:new Uint8Array(original)});
        need(bytes.length===original&&crc32(bytes)===crc,T`图片校验失败：${item.name}`);return bytes;
      }});
    }
    need(rows.length>0,T('这个ZIP中没有PNG、JPEG、WebP或GIF图片'));return rows.sort((a,b)=>a.path.localeCompare(b.path,'zh-CN'));
  }
  async function unpack(file,options={}){
    // Compatibility helper for small fixtures; the UI uses lazy openZip directly.
    if(!file.slice){const bytes=await file.arrayBuffer();file=Object.assign(new Blob([bytes]),{name:file.name});}
    const rows=await openZip(file,options),result=[];for(const row of rows)result.push({...row,bytes:await row.read()});return result;
  }
  function categories(icons,game=''){
    const paths=new Set();icons.filter(i=>!i.deletedAt&&(!game||i.game===game)).forEach(i=>{const parts=i.category.split('/');parts.forEach((_,index)=>paths.add(parts.slice(0,index+1).join('/')));});
    return [...paths].sort((a,b)=>a.localeCompare(b,'zh-CN'));
  }
  function filter(icons,{game='',category='',search='',deleted=false}={}){
    const words=String(search).normalize('NFKC').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    return icons.filter(i=>{
      if(!!i.deletedAt!==!!deleted||game&&i.game!==game||category&&i.category!==category&&!i.category.startsWith(category+'/'))return false;
      if(!words.length)return true;
      const content=[i.name,i.game,i.category].join(' ').normalize('NFKC').toLocaleLowerCase();return words.every(word=>content.includes(word));
    });
  }
  return {MIME,imagePath,classify,openZip,unpack,categories,filter};
});
