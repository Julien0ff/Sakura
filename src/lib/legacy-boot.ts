/**
 * Inline script of the <head>, for old browsers (Samsung TVs: Chromium 69 in 2020, 76 in 2021, 94 in 2022).
 * Adds the JS functions the site uses and they lack, then loads public/legacy.css (made by
 * scripts/legacy/build-css.mjs) and public/legacy.js. Recent browsers stop at the first lines.
 *
 * The page's async scripts come first in the <head>: from the cache, they can run before this one and
 * stop at their first word, `globalThis`. Those (no `load` event seen from here) are run again.
 *
 * Plain ES5: it must run before, and without, the compiled scripts.
 */
export const LEGACY_BOOT = `(function(w,d){
if('CSSLayerBlockRule' in w)return;
if(!w.globalThis){
w.globalThis=w;
var early=Array.from(d.querySelectorAll('script[async][src]'));
early.forEach(function(s){s.addEventListener('load',function(){early.splice(early.indexOf(s),1)})});
w.addEventListener('load',function(){early.slice().forEach(function(s){var n=d.createElement('script');n.async=false;n.src=s.getAttribute('src');d.head.appendChild(n)})});
}
function add(o,k,f){if(o&&!o[k])Object.defineProperty(o,k,{value:f,writable:true,configurable:true})}
var A=Array.prototype,S=String.prototype,P=Promise;
add(w,'queueMicrotask',function(f){P.resolve().then(f).catch(function(e){setTimeout(function(){throw e})})});
add(w,'structuredClone',function(v){return v===undefined?v:JSON.parse(JSON.stringify(v))});
add(w,'WeakRef',function(v){this.deref=function(){return v}});
add(w,'FinalizationRegistry',function(){this.register=this.unregister=function(){}});
add(Object,'fromEntries',function(i){var o={};Array.from(i).forEach(function(e){o[e[0]]=e[1]});return o});
add(Object,'hasOwn',function(o,k){return Object.prototype.hasOwnProperty.call(o,k)});
function at(n){n=Math.trunc(n)||0;return this[n<0?this.length+n:n]}
add(A,'at',at);add(S,'at',at);
add(A,'findLast',function(f,t){for(var i=this.length-1;i>=0;i--)if(f.call(t,this[i],i,this))return this[i]});
add(A,'findLastIndex',function(f,t){for(var i=this.length-1;i>=0;i--)if(f.call(t,this[i],i,this))return i;return -1});
add(A,'toSorted',function(f){return this.slice().sort(f)});
add(A,'toReversed',function(){return this.slice().reverse()});
add(A,'toSpliced',function(){var a=this.slice();a.splice.apply(a,arguments);return a});
add(A,'with',function(i,v){var a=this.slice();a[i<0?a.length+i:i]=v;return a});
add(S,'matchAll',function(r){var out=[],m,x=new RegExp(r.source||r,r.flags||'g');while((m=x.exec(this))){out.push(m);if(m[0]==='')x.lastIndex++}return out[Symbol.iterator]()});
add(S,'replaceAll',function(a,b){return a instanceof RegExp?this.replace(a,b):this.split(a).join(typeof b==='function'?b(a):b)});
add(P,'allSettled',function(l){return P.all(Array.from(l).map(function(p){return P.resolve(p).then(function(v){return{status:'fulfilled',value:v}},function(e){return{status:'rejected',reason:e}})}))});
add(P,'any',function(l){l=Array.from(l);return new P(function(ok,no){var n=l.length,errors=[];if(!n)no(new Error('empty'));l.forEach(function(p,i){P.resolve(p).then(ok,function(e){errors[i]=e;if(!--n){var x=new Error('All promises were rejected');x.errors=errors;no(x)}})})})});
add(P,'withResolvers',function(){var r={};r.promise=new P(function(a,b){r.resolve=a;r.reject=b});return r});
add(w.AbortSignal,'timeout',function(ms){var c=new AbortController();setTimeout(function(){c.abort()},ms);return c.signal});
add(w.AbortSignal,'any',function(l){var c=new AbortController();Array.from(l).forEach(function(s){if(s.aborted)c.abort();else s.addEventListener('abort',function(){c.abort()})});return c.signal});
add(w.AbortSignal&&AbortSignal.prototype,'throwIfAborted',function(){if(this.aborted)throw new DOMException('Aborted','AbortError')});
add(w.crypto,'randomUUID',function(){var b=crypto.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64;b[8]=b[8]&63|128;var h=Array.from(b,function(x){return(x+256).toString(16).slice(1)}).join('');return h.replace(/^(.{8})(.{4})(.{4})(.{4})/,'$1-$2-$3-$4-')});
add(w.URL,'canParse',function(u,b){try{new URL(u,b);return true}catch(e){return false}});
add(Element.prototype,'checkVisibility',function(){return this.getClientRects().length>0&&getComputedStyle(this).visibility!=='hidden'});
['matches','closest','querySelector','querySelectorAll'].forEach(function(k){[Element.prototype,Document.prototype].forEach(function(p){var f=p[k];if(f)p[k]=function(q){return f.call(this,String(q).replace(/:focus-visible/g,':focus'))}})});
[Element.prototype,Document.prototype,DocumentFragment.prototype].forEach(function(p){add(p,'replaceChildren',function(){while(this.lastChild)this.removeChild(this.lastChild);this.append.apply(this,arguments)})});
var h=d.documentElement,show=function(){h.style.visibility=''};
h.style.visibility='hidden';
var l=d.createElement('link');l.rel='stylesheet';l.href='/legacy.css';l.onload=l.onerror=show;d.head.appendChild(l);setTimeout(show,8000);
var s=d.createElement('script');s.src='/legacy.js';d.head.appendChild(s);
})(window,document)`.replace(/\n/g, '');
