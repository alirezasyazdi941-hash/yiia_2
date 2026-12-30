def edit(n,a,b,c=1):
    s=open(n,encoding='utf-8').read(); assert a in s,(n,a); open(n,'w',encoding='utf-8').write(s.replace(a,b,c))
# factory moves to its own module to avoid an import cycle
s=open('yazdiLmAdapter.js',encoding='utf-8').read(); i=s.index('export function createActiveLmAdapter'); open('yazdiLmAdapter.js','w',encoding='utf-8').write(s[:i].rstrip()+'\n')
open('lmFactory.js','w').write("""import { HttpYazdiLMAdapter } from './yazdiLmAdapter.js';
import { LocalYazdiLM } from './yazdiLocal.js';

export function createActiveLmAdapter(prefs) {
  if (prefs.yazdiLmEndpoint && prefs.yazdiLmEndpoint.trim()) {
    return new HttpYazdiLMAdapter(prefs.yazdiLmEndpoint.trim(), prefs.requestTimeoutMs || 10000);
  }
  return new LocalYazdiLM();
}
""")
edit('researchAgent.js',"import { createActiveLmAdapter } from './yazdiLmAdapter.js';","import { createActiveLmAdapter } from './lmFactory.js';")
edit('researchAgent.js',"realModelConnected: !lm.isMock,","realModelConnected: synth.realModelConnected ?? !lm.isMock,")
edit('researchAgent.js',"'Additional live verification needed (connect external SearchProvider and Yazdi LM endpoint).'","'Additional verification needed: sources are limited to snippets or too few claims were found.'")
edit('state.js',"mode: 'local_mock',","mode: 'on_device',")
edit('state.js',"adapterName: 'DeterministicMockYazdiLM'","adapterName: 'Alireza Yazdi LM (on-device)'")
edit('agentView.js','color:#d6d6d6;line-height:1.6;">','color:#d6d6d6;line-height:1.9;white-space:pre-wrap;" dir="auto">')
edit('settingsView.js',"'در نبود نقطه پایانی، آداپتور محلی قطعی اجرا می‌شود و هیچ ادعایی درباره اتصال مدل واقعی نمایش داده نمی‌شود.' : 'Without a configured endpoint, DeterministicMockYazdiLM runs locally and never claims a real language model is connected.'",
 "'در نبود نقطه پایانی، Alireza Yazdi LM روی همین دستگاه اجرا می‌شود. شواهد نقل مستقیم‌اند و پیش‌نویس مدل باید بررسی شود.' : 'Without a configured endpoint, Alireza Yazdi LM runs on this device. Evidence is quoted verbatim; the model draft must be checked.'")
edit('sw.js',"'yiia-shell-v0.2.0'","'yiia-shell-v0.3.0'")
edit('sw.js',"  './textrank.js',","  './textrank.js',\n  './lmFactory.js',\n  './yazdiLocal.js',\n  './llm-worker.js',\n  './next-token.js',\n  './alireza-yazdi-mini.json',\n  './alireza-yazdi-mini.bin',")
