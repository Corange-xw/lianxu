const test=require('node:test'),assert=require('node:assert/strict'),A=require('../src/policy-assets.js'),F=require('../src/vendor/fflate.min.js');
test('游戏图标路径按多级文件夹分类，保留中文名称，拒绝越界路径',()=>{
 const a=A.classify('图标库/杀戮尖塔/卡牌/铁甲战士/卡牌名称.png');assert.equal(a.game,'杀戮尖塔');assert.equal(a.category,'卡牌/铁甲战士');assert.equal(a.name,'卡牌名称');
 assert.equal(A.classify('遗物/图标.png',{game:'杀戮尖塔'}).game,'杀戮尖塔');assert.equal(A.imagePath('__MACOSX/._test.png'),null);assert.equal(A.imagePath('notes.txt'),null);assert.throws(()=>A.imagePath('../a.png'),/路径/);assert.throws(()=>A.imagePath('C:/a.png'),/绝对/);
});
test('ZIP批量导入保留文件夹与图片字节，只读取支持的图片',async()=>{
 const zipped=F.zipSync({'杀戮尖塔/遗物/测试.png':new Uint8Array([1,2,3]),'其他游戏/卡牌/测试.webp':new Uint8Array([4,5]),'readme.txt':new Uint8Array([7])});
 const file={name:'图库.zip',size:zipped.length,arrayBuffer:async()=>zipped.buffer};const rows=await A.unpack(file);assert.equal(rows.length,2);assert.deepEqual([...rows.find(r=>r.game==='杀戮尖塔').bytes],[1,2,3]);assert.equal(rows.find(r=>r.game==='其他游戏').mime,'image/webp');
 const bad=F.zipSync({'../x.png':new Uint8Array([1])});await assert.rejects(()=>A.unpack({name:'x.zip',size:bad.length,arrayBuffer:async()=>bad.buffer}),/路径/);
});
test('图标搜索同时匹配游戏、分类和名称，分类筛选包含下级，已删除不混入选择器',()=>{
 const icons=[{name:'甲',game:'杀戮尖塔',category:'卡牌/战士'},{name:'乙',game:'杀戮尖塔',category:'遗物'},{name:'丙',game:'其他',category:'卡牌',deletedAt:1}];
 assert.equal(A.filter(icons,{game:'杀戮尖塔',category:'卡牌'}).length,1);assert.equal(A.filter(icons,{search:'尖塔'}).length,2);assert.equal(A.filter(icons,{deleted:true}).length,1);assert.deepEqual(A.categories(icons,'杀戮尖塔'),['卡牌','卡牌/战士','遗物']);
});
test('编辑选图：多关键词可跨名称和分组匹配，兼容全角英文及空白',()=>{
 const icons=[{name:'打击',game:'杀戮尖塔',category:'卡牌/铁甲战士'},{name:'防御',game:'杀戮尖塔',category:'卡牌/铁甲战士'},{name:'Strike 2',game:'杀戮尖塔',category:'卡牌/静默猎手'},{name:'打击',game:'其他游戏',category:'卡牌'}];
 assert.deepEqual(A.filter(icons,{search:'  铁甲　打击  '}).map(i=>i.name),['打击']);
 assert.equal(A.filter(icons,{search:'ｓｔＲｉＫｅ ２',game:'杀戮尖塔'}).length,1);
 assert.equal(A.filter(icons,{search:'打击',category:'卡牌/铁甲战士'}).length,1);
 assert.equal(A.filter(icons,{search:'不存在'}).length,0);assert.equal(A.filter(icons,{search:'   '}).length,4);
});
function legacyZip(){
 // GBK: 杀戮尖塔/卡牌/铁甲战士/图标.png, as used by older Windows ZIP tools.
 const name=Buffer.from('c9b1c2bebce2cbfe2fbfa8c5c62fccfabcd7d5bdcabf2fcdbcb1ea2e706e67','hex'),data=Buffer.from([1,2,3]);
 const base=F.zipSync({'a.png':data},{level:0}),original=new DataView(base.buffer,base.byteOffset),crc=original.getUint32(14,true);
 const head=Buffer.alloc(30),entry=Buffer.alloc(46),end=Buffer.alloc(22);head.writeUInt32LE(0x04034b50);head.writeUInt32LE(crc,14);head.writeUInt32LE(3,18);head.writeUInt32LE(3,22);head.writeUInt16LE(name.length,26);
 entry.writeUInt32LE(0x02014b50);entry.writeUInt32LE(crc,16);entry.writeUInt32LE(3,20);entry.writeUInt32LE(3,24);entry.writeUInt16LE(name.length,28);
 end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);end.writeUInt32LE(46+name.length,12);end.writeUInt32LE(30+name.length+3,16);
 return Buffer.concat([head,name,data,entry,name,end]);
}
test('旧式Windows GBK图标包保留游戏、游戏内分组和中文名称，按需读取图片',async()=>{
 const bytes=legacyZip(),blob=Object.assign(new Blob([bytes]),{name:'图库.zip'}),rows=await A.openZip(blob);
 assert.equal(rows.length,1);assert.equal(rows[0].game,'杀戮尖塔');assert.equal(rows[0].category,'卡牌/铁甲战士');assert.equal(rows[0].name,'图标');assert.equal(rows[0].bytes,undefined);assert.deepEqual([...await rows[0].read()],[1,2,3]);
});
test('损坏或加密的ZIP在导入前给出错误，校验图片内容',async()=>{
 const bytes=legacyZip();bytes[30+bytes.readUInt16LE(26)]=9;const rows=await A.openZip(new Blob([bytes]));await assert.rejects(()=>rows[0].read(),/校验失败/);
 const encrypted=legacyZip();encrypted.writeUInt16LE(1,30+encrypted.readUInt16LE(26)+3+8);await assert.rejects(()=>A.openZip(new Blob([encrypted])),/密码/);
 await assert.rejects(()=>A.openZip(new Blob([new Uint8Array(24)])),/完整的ZIP/);
});
