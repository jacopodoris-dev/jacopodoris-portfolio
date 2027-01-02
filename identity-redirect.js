// Route provider callbacks to the same-origin workspace. No token is sent to another host.
(()=>{const p=new URLSearchParams(location.hash.slice(1));if(['invite_token','recovery_token','confirmation_token','email_change_token'].some(k=>p.has(k))){const u=new URL('creative-studio.html',location.href);u.hash=location.hash;location.replace(u.href)}})();
