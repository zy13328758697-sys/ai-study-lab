const test = require('node:test')
const assert = require('node:assert/strict')
const {blank,valid,same,merge} = require('../progress')
const note = {id:'u123',title:'复盘',w:1,kind:'复盘',body:'测试',ref:'',date:'12月'}
test('旧版备份可迁移，拒绝异常的内嵌事件参数',()=>{
  assert.ok(valid({...blank(),notes:[note]}))
  assert.ok(!valid({...blank(),notes:[{...note,id:"u1'"}]}))
  assert.ok(!valid({...blank(),custom:[{id:'u1',w:1,t:['测试','<img>','']}]}))
  assert.ok(!valid({...blank(),notes:[note,note]}))
  assert.ok(same({a:1,b:2},{b:2,a:1}))
})
test('保留不同设备的操作，包括取消勾选、删除、移动周次',()=>{
  const base = {...blank(),done:{'1-2':true},notes:[note]}
  const a = {...base,done:{'3-0':true},notes:[]}
  const b = {...base,done:{'1-2':true,'2-2':true},marks:{'2-3':true},current:3}
  const result=merge(base,a,b)
  assert.deepEqual(result,{...b,done:{'3-0':true,'2-2':true},notes:[]})
  assert.deepEqual(merge(base,b,a),result)
})
test('同时改笔记或一边删除一边编辑时不丢文本',()=>{
  const base={...blank(),notes:[note]}
  const a={...blank(),notes:[{...note,body:'甲'}]}
  const b={...blank(),notes:[{...note,body:'乙'}]}
  const result=merge(base,a,b)
  assert.ok(valid(result))
  assert.deepEqual(result.notes.map(n=>n.body),['甲','乙'])
  assert.match(result.notes[0].title,/冲突副本/)
  assert.deepEqual(merge(base,a,blank()),a)
  assert.deepEqual(merge(base,blank(),b),b)
  assert.deepEqual(merge(base,a,a),a)
})
