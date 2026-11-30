window.BBAdministrationScriptStarted=true;
(function(){
 const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const money=v=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(Number(v)||0);
 const $=id=>document.getElementById(id);
 async function actor(){const r=await db.auth.getUser();return r.data.user?.id||null;}
 async function mountOptimization(){
  const s=$("optimization"),p=s&&s.querySelector(".panel");if(!p)return;
  p.innerHTML='<h2>Operating performance</h2><p class="bb-status" id="bbOptStatus">Loading live business records…</p><div class="bb-fin-metrics" id="bbOptMetrics"></div><div class="bb-table-wrap"><table class="bb-table"><thead><tr><th>Service</th><th>Completed jobs</th><th>Completed value</th></tr></thead><tbody id="bbOptRows"></tbody></table></div>';
  const [jobs,pay,expenses,employees]=await Promise.all([db.from("jobs").select("service_type,status,final_amount"),db.from("payments").select("amount,status"),db.from("business_expenses").select("amount"),db.from("employees").select("id,employment_status")]);
  const err=[jobs,pay,expenses,employees].find(x=>x.error);if(err){$("bbOptStatus").textContent="Unable to load operating report: "+err.error.message;return;}
  const done=jobs.data.filter(x=>x.status==="completed"),revenue=pay.data.filter(x=>x.status==="verified").reduce((a,x)=>a+Number(x.amount||0),0),expense=expenses.data.reduce((a,x)=>a+Number(x.amount||0),0),active=employees.data.filter(x=>x.employment_status==="active").length;
  $("bbOptMetrics").innerHTML=[["Verified payments",money(revenue)],["Expenses recorded",money(expense)],["Completed jobs",done.length],["Active employees",active]].map(x=>'<div class="bb-fin-metric"><span>'+x[0]+'</span><strong>'+x[1]+'</strong></div>').join("");
  const by={};done.forEach(x=>{const k=x.service_type||"Other";by[k]=by[k]||{n:0,v:0};by[k].n++;by[k].v+=Number(x.final_amount||0);});
  $("bbOptRows").innerHTML=Object.keys(by).map(k=>'<tr><td>'+esc(k)+'</td><td>'+by[k].n+'</td><td>'+money(by[k].v)+'</td></tr>').join("")||'<tr><td colspan="3">No completed jobs recorded yet.</td></tr>';
  $("bbOptStatus").textContent="Live operational summary. Expense totals are recorded expenses, not a bank balance or profit calculation.";
 }
 async function mountSettings(){
  const s=$("settings"),p=s&&s.querySelector(".panel");if(!p)return;
  p.innerHTML='<h2>Business settings</h2><p class="bb-status" id="bbSettingsStatus">Loading settings…</p><form id="bbSettingsForm"><div class="bb-form-grid"><label class="bb-field"><span>Public business phone</span><input name="phone"></label><label class="bb-field"><span>Business email</span><input name="email" type="email"></label><label class="bb-field"><span>Website</span><input name="website"></label><label class="bb-field"><span>Service area</span><input name="service_area"></label><label class="bb-field"><span>Customer payment terms</span><input name="payment_terms"></label></div><div class="bb-modal-actions"><button class="bb-primary">Save business settings</button></div></form>';
  const form=$("bbSettingsForm"),status=$("bbSettingsStatus"),r=await db.from("business_settings").select("setting_value").eq("setting_key","company_profile").maybeSingle();
  if(r.error){status.textContent="Could not load settings: "+r.error.message;return;}
  const v=r.data?.setting_value||{};["phone","email","website","service_area","payment_terms"].forEach(k=>form.elements[k].value=v[k]||"");
  form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector("button");b.disabled=true;const value={};["phone","email","website","service_area","payment_terms"].forEach(k=>value[k]=form.elements[k].value.trim());const u=await actor();const save=await db.from("business_settings").upsert({setting_key:"company_profile",setting_value:value,updated_by:u,updated_at:new Date().toISOString()});status.textContent=save.error?"Save failed: "+save.error.message:"Business settings saved.";b.disabled=false;};
 }
 async function mountPolicies(){
  const s=$("policies"),p=s&&s.querySelector(".panel");if(!p)return;
  p.innerHTML='<h2>Company policies & customer terms</h2><p class="bb-status" id="bbPolicyStatus">Loading policy records…</p><form id="bbPolicyForm"><div class="bb-form-grid"><label class="bb-field"><span>Payment policy</span><textarea name="payment"></textarea></label><label class="bb-field"><span>Junk removal policy</span><textarea name="junk_removal"></textarea></label><label class="bb-field"><span>Snow removal policy</span><textarea name="snow_removal"></textarea></label><label class="bb-field"><span>Property access / authorization</span><textarea name="property_authorization"></textarea></label></div><div class="bb-modal-actions"><button class="bb-primary">Save policies</button></div></form>';
  const form=$("bbPolicyForm"),status=$("bbPolicyStatus"),r=await db.from("business_settings").select("setting_value").eq("setting_key","company_policies").maybeSingle();
  if(r.error){status.textContent="Could not load policies: "+r.error.message;return;}
  const v=r.data?.setting_value||{};["payment","junk_removal","snow_removal","property_authorization"].forEach(k=>form.elements[k].value=v[k]||"");
  form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector("button");b.disabled=true;const value={};["payment","junk_removal","snow_removal","property_authorization"].forEach(k=>value[k]=form.elements[k].value.trim());const save=await db.from("business_settings").upsert({setting_key:"company_policies",setting_value:value,updated_by:await actor(),updated_at:new Date().toISOString()});status.textContent=save.error?"Save failed: "+save.error.message:"Policies saved.";b.disabled=false;};
 }
 async function mountCommunications(){
  const s=$("communications"),p=s&&s.querySelector(".panel");if(!p)return;
  p.innerHTML='<h2>Customer communication templates</h2><p class="bb-status" id="bbCommsStatus">Loading templates…</p><form id="bbCommsForm"><div class="bb-form-grid"><label class="bb-field"><span>New inquiry reply</span><textarea name="inquiry"></textarea></label><label class="bb-field"><span>Estimate follow-up</span><textarea name="estimate"></textarea></label><label class="bb-field"><span>Job confirmation</span><textarea name="confirmation"></textarea></label><label class="bb-field"><span>Payment reminder</span><textarea name="payment_reminder"></textarea></label></div><div class="bb-modal-actions"><button class="bb-primary">Save templates</button></div></form><p class="note">These are saved drafts only. This portal does not send texts or emails.</p>';
  const form=$("bbCommsForm"),status=$("bbCommsStatus"),r=await db.from("business_settings").select("setting_value").eq("setting_key","communication_templates").maybeSingle();
  if(r.error){status.textContent="Could not load templates: "+r.error.message;return;}
  const v=r.data?.setting_value||{};["inquiry","estimate","confirmation","payment_reminder"].forEach(k=>form.elements[k].value=v[k]||"");
  form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector("button");b.disabled=true;const value={};["inquiry","estimate","confirmation","payment_reminder"].forEach(k=>value[k]=form.elements[k].value.trim());const save=await db.from("business_settings").upsert({setting_key:"communication_templates",setting_value:value,updated_by:await actor(),updated_at:new Date().toISOString()});status.textContent=save.error?"Save failed: "+save.error.message:"Communication templates saved.";b.disabled=false;};
 }
 async function mountSecurity(){
  const s=$("security"),p=s&&s.querySelector(".panel");if(!p)return;
  p.innerHTML='<h2>Security & administrative activity</h2><p class="bb-status" id="bbSecurityStatus">Loading activity…</p><div class="bb-table-wrap"><table class="bb-table"><thead><tr><th>Time</th><th>Action</th><th>Record type</th><th>Record ID</th><th>Details</th></tr></thead><tbody id="bbSecurityRows"></tbody></table></div>';
  const [log,profile]=await Promise.all([db.from("admin_activity_log").select("*").order("created_at",{ascending:false}).limit(100),db.auth.getUser()]);
  if(log.error){$("bbSecurityStatus").textContent="Could not load activity log: "+log.error.message;return;}
  $("bbSecurityStatus").textContent="Signed in as "+(profile.data.user?.email||"admin")+" · "+log.data.length+" logged event(s)";
  $("bbSecurityRows").innerHTML=log.data.map(x=>'<tr><td>'+esc(new Date(x.created_at).toLocaleString())+'</td><td>'+esc(x.action)+'</td><td>'+esc(x.entity_type||"—")+'</td><td>'+esc(x.entity_id||"—")+'</td><td>'+esc(JSON.stringify(x.details||{}))+'</td></tr>').join("")||'<tr><td colspan="5">No activity events have been recorded yet.</td></tr>';
 }
 async function mountAccess(){
  const s=$("accessibility"),p=s&&s.querySelector(".panel");if(!p)return;
  p.innerHTML='<h2>Partner administrator accounts</h2><p class="bb-status" id="bbAccessStatus">Checking your administrator session…</p>';
  const status=()=> $("bbAccessStatus");
  try {
   const u=await db.auth.getUser();
   if(u.error)throw u.error;
   if(!u.data.user){p.innerHTML='<h2>Admin access</h2><p class="bb-status">Your session is not active. Please sign in again.</p>';return;}
   const profile=await db.from("admin_profiles").select("email,display_name,role,is_active").eq("user_id",u.data.user.id).maybeSingle();
   if(profile.error)throw profile.error;
   if(!profile.data||profile.data.role!=="super_admin"||profile.data.is_active!==true){
    p.innerHTML='<h2>Admin access</h2><p class="bb-status">An active Super Admin account is required to manage partner invitations.</p>';return;
   }
   p.innerHTML='<h2>Partner administrator accounts</h2><p class="bb-status">Signed in as '+esc(profile.data.email||u.data.user.email)+' · Super Admin</p><p>Generate a private, one-time invitation link for each approved partner. Share each link directly with its intended recipient. They will create their own password; you will never see or set it.</p><form id="bbPartnerInviteForm"><div class="bb-form-grid"><label class="bb-field"><span>Alex — email address</span><input name="alex_email" type="email" value="agaudettesr33@icloud.com" required autocomplete="off"></label><label class="bb-field"><span>Shawn — email address</span><input name="shawn_email" type="email" value="shawn12582@gmail.com" required autocomplete="off"></label><label class="bb-field"><span>Assigned role</span><input value="Super Admin" disabled></label></div><div class="bb-modal-actions"><button class="bb-primary" id="bbInviteAlex" type="button">Generate Alex link</button><button class="bb-primary" id="bbInviteShawn" type="button">Generate Shawn link</button></div><p class="bb-status" id="bbInviteStatus" aria-live="polite"></p><div class="bb-invite-link" id="bbAlexLinkBox" hidden><strong>Alex's private invitation link</strong><input id="bbAlexLink" type="text" readonly aria-label="Alex invitation link"><button class="bb-primary" id="bbCopyAlex" type="button">Copy Alex link</button></div><div class="bb-invite-link" id="bbShawnLinkBox" hidden><strong>Shawn's private invitation link</strong><input id="bbShawnLink" type="text" readonly aria-label="Shawn invitation link"><button class="bb-primary" id="bbCopyShawn" type="button">Copy Shawn link</button></div></form><div class="bb-tax-notice"><strong>Security</strong><p>Only the two approved partner email addresses can be invited. Generating a link creates the partner account invitation. Each link is private and can be used once. Share it only with the named partner; anyone who obtains it may be able to claim the invitation before they do. Link expiry follows your Supabase Auth settings.</p></div>';
   const generate=async(which)=>{
    const form=$("bbPartnerInviteForm"),email=form.elements[which+"_email"].value.trim().toLowerCase(),button=$(which==="alex"?"bbInviteAlex":"bbInviteShawn"),msg=$("bbInviteStatus"),box=$(which==="alex"?"bbAlexLinkBox":"bbShawnLinkBox"),field=$(which==="alex"?"bbAlexLink":"bbShawnLink");
    if(!email){msg.textContent="Enter the partner email address.";return;}
    button.disabled=true;msg.textContent="Generating a private invitation link…";
    try{
     const result=await db.functions.invoke("register-super-admin",{body:{email}});
     if(result.error)throw result.error;
     if(result.data?.error)throw new Error(result.data.error);
     if(!result.data?.invitation_url)throw new Error("The server did not return an invitation link.");
     field.value=result.data.invitation_url;box.hidden=false;
     msg.textContent="Private invitation link created for "+email+". Copy it and send it directly to that partner.";
    }catch(error){msg.textContent="Link generation failed: "+(error.message||"Unknown error");}
    finally{button.disabled=false;}
   };
   const copy=async(which)=>{
    const field=$(which==="alex"?"bbAlexLink":"bbShawnLink"),msg=$("bbInviteStatus");
    try{await navigator.clipboard.writeText(field.value);msg.textContent="Invitation link copied. Send it only to "+(which==="alex"?"Alex":"Shawn")+".";
    }catch{field.focus();field.select();msg.textContent="Select and copy the invitation link manually. Share it only with the intended partner.";}
   };
   $("bbInviteAlex").onclick=()=>generate("alex");$("bbInviteShawn").onclick=()=>generate("shawn");
   $("bbCopyAlex").onclick=()=>copy("alex");$("bbCopyShawn").onclick=()=>copy("shawn");
  } catch(error) {
   if(status())status().textContent="Could not load administrator access: "+(error.message||"Unknown error");
  }
 }
 function styles(){const s=document.createElement("style");s.textContent='.bb-invite-link{display:grid;gap:9px;margin:14px 0;padding:14px;border:1px solid #cbd5e1;border-radius:9px;background:#f8fafc}.bb-invite-link input{width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px}.bb-fin-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:10px;margin:16px 0}.bb-fin-metric{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:13px}.bb-fin-metric span{display:block;color:#64748b;font-size:11px}.bb-fin-metric strong{display:block;font-size:18px;margin-top:6px}#bbPolicyForm textarea,#bbCommsForm textarea{min-height:100px}';document.head.appendChild(s);}
 async function start(){styles();const jobs=[["optimization",mountOptimization],["settings",mountSettings],["policies",mountPolicies],["communications",mountCommunications],["security",mountSecurity],["accessibility",mountAccess]];await Promise.all(jobs.map(async([id,fn])=>{try{await fn();}catch(error){const section=$(id),panel=section&&section.querySelector(".panel");if(panel)panel.innerHTML="<h2>"+id.replace(/-/g," ")+"</h2><p class=\"bb-status\">Module could not initialize: "+esc(error.message||error)+"</p>";console.error("Admin module "+id,error);}}));window.BBAdministrationModulesReady=true;}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();