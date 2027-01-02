// Standalone Google Apps Script. No Drive access, no write access to GitHub.
const hub = 'tinaj0508/ai-intelligence-hub';
const live = 'https://tinaj0508.github.io/ai-intelligence-hub/generated/db.json';
function readPublic(url, name) {
  const r = UrlFetchApp.fetch(url, {muteHttpExceptions:true});
  if (r.getResponseCode() !== 200) throw Error(name+' HTTP '+r.getResponseCode());
  return JSON.parse(r.getContentText());
}
function compareHub(date, source, db) {
  if (db.manifest.demo !== false) return 'DEMO_OR_INVALID';
  const rows = db.daily.filter(x=>x.date===date);
  if (rows.length !== 1) return 'PAGES_MISSING_OR_DUPLICATE';
  const ids = source.event_ids;
  if (source.date !== date || !Array.isArray(ids) || !ids.length ||
      new Set(ids).size !== ids.length) return 'SOURCE_INVALID';
  if (JSON.stringify(rows[0].event_ids)!==JSON.stringify(ids)) return 'IDS_DIFFER';
  const found = new Set(db.events.map(e=>e.id));
  return ids.every(id=>found.has(id)) ? 'OK' : 'BROKEN_REFERENCE';
}
function diagnose(status, key, model) {
  const base='https://generativelanguage.googleapis.com/v1beta/models';
  const headers={'x-goog-api-key':key};
  if (!model) {
    const r=UrlFetchApp.fetch(base,{headers, muteHttpExceptions:true});
    if (r.getResponseCode()!==200) throw Error('models '+r.getResponseCode());
    const m=JSON.parse(r.getContentText()).models.find(x=>
      /^models\/gemini-[0-9.]+-flash(-lite)?$/.test(x.name) &&
      x.supportedGenerationMethods.includes('generateContent'));
    if (!m) throw Error('set GEMINI_MODEL');
    model=m.name.slice(7);
  }
  if (!/^gemini-[a-z0-9.-]+$/.test(model)) throw Error('model');
  const prompt='公開 AI Hub 每日驗收。RAW 是 main 日報，PAGES 是部署資料。BROKEN_REFERENCE 只代表正式站日報引用的事件 ID 在 events 中缺失，請核對缺少的事件 ID，與網址無關。IDS_DIFFER 表示兩份事件 ID 清單不同。只依狀態以繁中回覆。OK 只回「日報與事件引用一致」，不追加建議。其他狀態只用一句話說明影響和一個最小檢查步驟，未驗證不得斷言故障或推測根因。P1 限已證實的全站或部署失敗，P2 為局部缺漏或引用異常，證據不足標待確認。不得要求敏感資訊或擴大檢查。狀態 '+status;
  const r=UrlFetchApp.fetch(base+'/'+model+':generateContent',{
    method:'post',headers,contentType:'application/json',muteHttpExceptions:true,
    payload:JSON.stringify({contents:[{parts:[{text:prompt}]}]})});
  if (r.getResponseCode()!==200) throw Error('generate '+r.getResponseCode());
  return JSON.parse(r.getContentText()).candidates[0].content.parts.map(x=>x.text||'').join('').slice(0,350);
}
function checkHub(){
  const lock=LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const p=PropertiesService.getScriptProperties();
    const now=new Date(), date=Utilities.formatDate(now,'Asia/Taipei','yyyy-MM-dd');
    let status='CHECK_ERROR';
    try {
      const src=readPublic('https://raw.githubusercontent.com/'+hub+'/main/data/daily/'+date+'.json','RAW');
      status=compareHub(date,src,readPublic(live,'PAGES'));
    } catch(e) { if (/^(RAW|PAGES) HTTP \d+$/.test(e.message)) status=e.message; }
    const signature=date+' '+status;
    if (p.getProperty('LAST')===signature) return console.log(signature);
    let tip='Gemini 未設定';
    const key=p.getProperty('GEMINI_API_KEY');
    if (key) {
      try { tip=diagnose(status,key,p.getProperty('GEMINI_MODEL')); }
      catch(e) { tip='Gemini 未完成，請檢查模型、金鑰或額度'; }
    }
    const report=signature+'\n'+tip+'\n'+live;
    console.log(report);
    p.setProperty('REPORT',report);
    if (status!=='OK' || tip.startsWith('Gemini 未')) {
      MailApp.sendEmail(Session.getEffectiveUser().getEmail(),'[HubOps] '+signature,report);
    }
    p.setProperty('LAST',signature);
  } finally { lock.releaseLock(); }
}
function stopHub(){
  ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='checkHub')
    .forEach(t=>ScriptApp.deleteTrigger(t));
}
function installHub(){
  stopHub();
  [10,19].forEach(h=>ScriptApp.newTrigger('checkHub').timeBased().inTimezone('Asia/Taipei')
    .atHour(h).nearMinute(35).everyDays(1).create());
  PropertiesService.getScriptProperties().deleteProperty('LAST');
  checkHub();
}
