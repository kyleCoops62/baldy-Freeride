// Lint the built game module (one ES module, every src/js file in one scope). Two rules that catch real bugs here:
// no-undef (a typo'd or missing name) and no-use-before-define for variables at the same scope (the TDZ pitfall: a top-level
// const/let used by top-level code in an earlier file). Function declarations hoist, and uses inside functions run later, so both are allowed.
import globals from 'globals';
export default [{
  languageOptions:{ecmaVersion:2023,sourceType:'module',globals:{...globals.browser, /* lift meshes 24_lifts hangs on window */ ...Object.fromEntries(['_cabs','_chairTw','_chairTwProc','_chairs','_rlow','_rlowF','_rtop','_rtopF','_termProc','_terms'].map(k=>[k,'writable']))}},
  rules:{'no-undef':'error','no-use-before-define':['error',{functions:false,classes:true,variables:false}]}
}];
