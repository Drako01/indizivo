'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');

// dist/mcp.mjs is built by `npm test` (scripts/build-mcp.mjs) before the suites run.
const root=path.resolve(__dirname,'..');
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));

test('the MCP declaration and manifest offer one read-only diagnosis tool',()=>{
 assert.deepEqual(pkg.armotusitio.mcp,{protocol:1,command:'node',args:['dist/mcp.mjs','mcp'],tools:'dist/mcp-tools.json'});
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'dist/mcp-tools.json'),'utf8'));
 assert.equal(manifest.server.version,pkg.version);
 assert.deepEqual(manifest.tools.map(t=>[t.name,t.annotations.readOnlyHint,t.annotations.destructiveHint,t.annotations.openWorldHint]),
  [['indizivo_diagnose_project',true,false,false]]);
});

test('diagnose_project reports the panel checks and puts the ones needing attention in the summary',async()=>{
 const project=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'indizivo-mcp-')));
 try{
  fs.writeFileSync(path.join(project,'package.json'),JSON.stringify({name:'demo',engines:{node:'>=1'},scripts:{dev:'vite --port 5199'}}));
  const server=(await import('../dist/mcp.mjs')).default;
  const result=await server.tools[0].run({},{root:project,locale:'en',signal:new AbortController().signal,progress:async()=>{},resolvePath:async p=>path.join(project,p)});
  assert.equal(result.data.state,'completed');
  const ids=result.data.checks.map(c=>c.id);
  assert.ok(ids.includes('node'),ids.join(','));
  assert.ok(result.data.checks.every(c=>typeof c.detail==='string'&&typeof c.suggestion==='string'));
  assert.match(result.summary,/^\d+ check\(s\), \d+ need attention; diagnosis completed\./);
 }finally{fs.rmSync(project,{recursive:true,force:true});}
});
