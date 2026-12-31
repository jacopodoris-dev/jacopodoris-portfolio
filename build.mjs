import {readdir,cp,mkdir,rm} from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});await mkdir('dist');
for(const f of await readdir('.',{withFileTypes:true})){if(f.name==='assets'||(f.isFile()&&/\.(html|js|css)$/.test(f.name)))await cp(f.name,'dist/'+f.name,{recursive:true});}
