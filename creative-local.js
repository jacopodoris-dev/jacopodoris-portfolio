(()=>{'use strict';
function dbOpen(){return new Promise((ok,no)=>{const r=indexedDB.open('jd-creative-local',1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('drafts'))r.result.createObjectStore('drafts')};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error||Error('Archivio locale non disponibile.'));r.onblocked=()=>no(Error('Chiudi le altre schede dello Studio e riprova.'))})}
async function get(){const db=await dbOpen();return new Promise((ok,no)=>{const t=db.transaction('drafts','readonly'),r=t.objectStore('drafts').get('draft');let value;r.onsuccess=()=>{value=r.result};t.oncomplete=()=>{db.close();ok(value)};t.onerror=t.onabort=()=>{db.close();no(t.error||r.error||Error('Lettura della bozza non riuscita.'))}})}
async function put(v){const db=await dbOpen();return new Promise((ok,no)=>{const t=db.transaction('drafts','readwrite');t.objectStore('drafts').put(v,'draft');t.oncomplete=()=>{db.close();ok()};t.onerror=t.onabort=()=>{db.close();no(t.error||Error('Salvataggio della bozza non riuscito.'))}})}
window.JDLocal={get,put};
})();
