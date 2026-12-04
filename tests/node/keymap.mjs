import assert from 'node:assert/strict';
export default function keymap(){
  const {KMAP,kmAssign,kmTable}=globalThis.__EV('({KMAP,kmAssign,kmTable})');
  const bind=(key,code)=>{kmAssign(key,code);return kmTable();};
  let t=bind('KeyA','KeyC');
  assert.equal(t.KeyC,'KeyA');
  assert.equal(t.KeyA,'KeyC');
  t=bind('KeyA','KeyP');
  assert.equal(t.KeyP,'KeyA');
  assert.equal(t.KeyC,'__none');
  assert.equal(t.KeyA,'KeyC');
  t=bind('KeyC','KeyC');
  assert.equal(t.KeyC,undefined);
  assert.equal(t.KeyA,'__none');
  t=bind('KeyA','KeyA');
  assert.deepEqual(Object.keys(t),[]);
  assert.deepEqual(Object.keys(KMAP),[]);
  console.log('PASS occupied bindings swap, free keys release and defaults restore');
}
