// node tools/tmp-edit.cjs file  < JSON [[old,new],...]   strict replacements
const fs=require('fs');const f=process.argv[2];let s=fs.readFileSync(f,'utf8');
const ops=eval(fs.readFileSync(0,'utf8'));
for(const [a,b] of ops){const n=s.split(a).length-1;if(n!==1){console.error('eslesme '+n+': '+a.slice(0,80));process.exitCode=1;continue;}s=s.replace(a,()=>b);}
fs.writeFileSync(f,s);
