import test from 'node:test';
import assert from 'node:assert/strict';
import {healthResults,centralHealthMarkup,refreshSystemHealth} from '../public/system-health.mjs';
import {healthPanel} from '../public/sync-view.mjs';
test('central health is visible to Owner/Operations only via manager panel permission',()=>{
 assert.match(healthPanel(true),/Central System Health Centre/);
 assert.doesNotMatch(healthPanel(false),/Central System Health Centre/);
 assert.match(centralHealthMarkup(),/Check system status/);
});
test('labels are explicit and all returned text is HTML escaped',()=>{
 const result=healthResults({checkedAt:Date.UTC(2026,11,28),workspaceRevision:7,services:[{label:'Coridr',status:'not_configured',detail:'<script>bad</script>'},{label:'Live messaging',status:'configured'}]});
 assert.match(result,/Not configured/); assert.match(result,/Configured · not live-tested/);assert.match(result,/&lt;script&gt;/);assert.doesNotMatch(result,/<script>/);
 assert.throws(()=>healthResults({services:[]}));
});
test('refresh is GET-only, no-store, bounded, with no cached stale report on error',async()=>{
 let result={textContent:'',innerHTML:''},panel={isConnected:true,querySelector:()=>result},button={closest:()=>panel,disabled:false};
 await refreshSystemHealth(button,async(url,options)=>{assert.equal(url,'/api/gryn/system-health');assert.equal(options.cache,'no-store');assert.equal(options.credentials,'same-origin');assert.equal(options.method,undefined);return {ok:false,status:403}});
 assert.match(result.textContent,/Owner or Operations/);assert.equal(button.disabled,false);
});
