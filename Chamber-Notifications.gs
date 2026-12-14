// Deploy from the Chamber account. Only the fixed Chamber inbox receives submissions.
const inbox='haysvillechamber@gmail.com';
const forms={
 luncheon:['January 28, 2027 luncheon RSVP','email','person email count','company guests phone'],
 membershipForm:['Membership application','appEmail','appEmployees appName appEmail appAddress appCity appState appZip','appBusiness appSecond appPhone appCategory appWebsite appMessage'],
 contactForm:['Chamber inquiry','contactEmail','contactName contactEmail contactSubject contactMessage',''],
 eventSubmissionForm:['Event for review','eventContactEmail','eventName eventHost eventDate eventStart eventLocation eventDescription eventContactName eventContactEmail','eventEnd eventLink eventContactPhone']
};
const rates=['Individual — $50 annually','Couple — $75 annually','1–4 employees — $125 annually','5–13 employees — $225 annually','14–50 employees — $300 annually','51+ employees — $500 annually'];
function authorizeChamber(){return MailApp.getRemainingDailyQuota()}
function doPost(e){
 const page=message=>HtmlService.createHtmlOutput('<main style="font:18px/1.5 Arial;color:#26286c;max-width:600px;margin:8% auto;padding:24px"><h1>Haysville Chamber of Commerce</h1><p>'+message+'</p><p>Questions? Call 316-529-2461.</p></main>').addMetaTag('viewport','width=device-width, initial-scale=1');
 const invalid=()=>page('Your form was not sent. Return to the original tab and check your information.');
 const failed=()=>page('Delivery could not be confirmed. Please contact haysvillechamber@gmail.com.');
 try{
  const p=e.parameter;
  if(p.faxcheck||!Object.prototype.hasOwnProperty.call(forms,p.kind))return invalid();
  const [subject,email,mandatory,optional]=forms[p.kind],required=mandatory.split(' ');
  const get=k=>String(p[k]||'').trim();
  if(p.kind==='luncheon'){
   if(Date.now()>Date.parse('2027-01-25T17:00:00-06:00'))return page('Reservations have closed. Please call the Chamber.');
   if(!/^[1-9][0-9]{0,4}$/.test(get('count')))return invalid();
  }
  if(p.kind==='membershipForm'){
   let i=rates.indexOf(get('appEmployees'));
   if(i<0)return invalid();
   if(i===1)required.push('appSecond');
   if(i>1)required.push('appBusiness');
  }
  const keys=[...new Set(required.concat(optional.split(' ').filter(Boolean)))];
  if(required.some(k=>!get(k))||keys.some(k=>get(k).length>1000)||!/^\S+@[^\s@]+\.\S+$/.test(get(email))||/[\r\n,;<>]/.test(p[email]))return invalid();
  if(p.kind==='eventSubmissionForm'&&get('eventEnd')&&get('eventEnd')<=get('eventStart'))return invalid();
  const body=keys.filter(get).map(k=>k.replace(/^(app|contact|event)/,'').replace(/([A-Z])/g,' $1').trim().replace(/^Employees$/,'Membership and dues')+': '+get(k)).join('\n');
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(3000))return failed();
  try{
   const cache=CacheService.getScriptCache(),key=Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,subject+body));
   if(cache.get(key))return page('This submission was already received.');
   if(authorizeChamber()<1)return failed();
   MailApp.sendEmail({to:inbox,subject:'[Chamber website] '+subject,body:body,replyTo:get(email)});
   cache.put(key,'1',600);
  }finally{lock.releaseLock()}
  return page('Thank you. Your form was sent to the Chamber.'+(p.kind==='eventSubmissionForm'?' Events require review before publication.':''));
 }catch(error){return failed()}
}
