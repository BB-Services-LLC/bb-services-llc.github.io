(function(){
 const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const money=v=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(Number(v)||0);
 const owners=[
  {name:"David Roy",current:30,after:40,target:0},
  {name:"Alex",current:35,after:30,target:10000},
  {name:"Shawn",current:35,after:30,target:10000}
 ];
 async function mountOwnerDraw(){
  const section=document.getElementById("tax-draw");if(!section)return;
  const panel=section.querySelector(".panel");if(!panel)return;
  panel.innerHTML='<div class="bb-module-head"><div><h2>Massachusetts partnership tax & owner ledger</h2><p>BB Services LLC · Multi-member LLC taxed as a partnership · Massachusetts</p></div><button class="bb-primary" id="bbAddFinancialEntry">+ Add entry</button></div>'+
   '<div class="bb-tax-notice"><strong>Tax status configured</strong><p>Federal Form 1065 and Massachusetts Form 3 / Schedule 3K-1 framework. This screen tracks records and preliminary profit allocations; it does not prepare returns or calculate each owner’s final personal tax bill.</p></div>'+
   '<h3 class="bb-fin-subhead">Ownership schedule</h3><div class="bb-owner-grid" id="bbOwnerGrid"></div>'+
   '<div class="bb-capital-progress" id="bbCapitalProgress"></div>'+
   '<h3 class="bb-fin-subhead">Preliminary profit allocation calculator</h3><div class="bb-allocation-box"><p>Enter a partnership taxable-profit figure confirmed by your bookkeeper or tax professional. Choose the ownership schedule that applies to the period being reviewed.</p><div class="bb-allocation-controls"><label>Partnership taxable profit ($)<input id="bbProfitInput" type="number" min="0" step=".01" placeholder="Enter confirmed profit"></label><label>Ownership schedule<select id="bbShareSchedule"><option value="current">Before $20,000 repayment</option><option value="after">After both $10,000 repayments</option></select></label></div><div id="bbAllocationResults" class="bb-allocation-results">Enter a profit amount to preview each owner’s share.</div><p class="bb-fin-footnote">This is an allocation preview, not a tax estimate. It does not calculate federal income tax, self-employment tax, Massachusetts personal income tax, credits, deductions, or annual proration across a mid-year ownership change.</p></div>'+
   '<h3 class="bb-fin-subhead">Tax and owner cash ledger</h3><p class="bb-fin-desc">Record actual owner draws, tax-reserve transfers, retained earnings, contributions, reimbursements, and repayments of Alex’s and Shawn’s initial capital. Ledger entries do not move money at your bank.</p>'+
   '<div class="bb-status" id="bbFinancialStatus">Loading financial records…</div><div class="bb-fin-metrics" id="bbFinancialMetrics"></div><div class="bb-table-wrap"><table class="bb-table"><thead><tr><th>Date</th><th>Type</th><th>Owner</th><th>Amount</th><th>Method</th><th>Notes</th></tr></thead><tbody id="bbFinancialRows"></tbody></table></div><div id="bbFinancialModal"></div>';
  const status=document.getElementById("bbFinancialStatus"),rowsEl=document.getElementById("bbFinancialRows"),metrics=document.getElementById("bbFinancialMetrics"),host=document.getElementById("bbFinancialModal");
  const types={owner_draw:"Owner draw",tax_reserve:"Tax reserve",retained_earnings:"Retained earnings",owner_contribution:"Owner contribution",reimbursement:"Reimbursement",capital_return:"Return of initial capital"};
  let rows=[];
  const byOwner=name=>rows.filter(x=>x.entry_type==="capital_return"&&String(x.owner_name||"").trim().toLowerCase()===name.toLowerCase()).reduce((s,x)=>s+Number(x.amount||0),0);
  function renderOwnership(){
   const repaidA=Math.min(10000,byOwner("Alex")),repaidS=Math.min(10000,byOwner("Shawn"));
   const complete=repaidA>=10000&&repaidS>=10000;
   document.getElementById("bbOwnerGrid").innerHTML=owners.map(o=>'<div class="bb-owner-card"><strong>'+esc(o.name)+'</strong><div class="bb-owner-shares"><span>Current</span><b>'+o.current+'%</b><span>After repayment</span><b>'+o.after+'%</b></div></div>').join("");
   document.getElementById("bbCapitalProgress").innerHTML='<div class="bb-capital-row"><span>Alex returned</span><strong>'+money(repaidA)+' / $10,000</strong></div><div class="bb-capital-track"><i style="width:'+Math.min(100,repaidA/100)+'%"></i></div><div class="bb-capital-row"><span>Shawn returned</span><strong>'+money(repaidS)+' / $10,000</strong></div><div class="bb-capital-track"><i style="width:'+Math.min(100,repaidS/100)+'%"></i></div><div class="bb-capital-total"><strong>'+money(repaidA+repaidS)+' / $20,000 returned</strong><span>'+(complete?"Repayment milestone recorded. Confirm the agreement amendment and effective date before using the new percentages for tax reporting.":"Ownership remains 30% / 35% / 35% until both individual $10,000 targets are met.")+'</span></div>';
   const schedule=document.getElementById("bbShareSchedule");if(schedule){schedule.querySelector('option[value="after"]').disabled=!complete;if(!complete&&schedule.value==="after")schedule.value="current";}
  }
  function renderAllocation(){
   const amount=Number(document.getElementById("bbProfitInput").value);
   const schedule=document.getElementById("bbShareSchedule").value;
   const out=document.getElementById("bbAllocationResults");
   if(!Number.isFinite(amount)||amount<0||document.getElementById("bbProfitInput").value===""){out.textContent="Enter a profit amount to preview each owner’s share.";return;}
   const shares=schedule==="after"?owners.map(o=>o.after):owners.map(o=>o.current);
   out.innerHTML=owners.map((o,i)=>'<div class="bb-allocation-row"><span>'+esc(o.name)+' · '+shares[i]+'%</span><strong>'+money(amount*shares[i]/100)+'</strong></div>').join("")+'<div class="bb-allocation-row bb-allocation-total"><span>Total allocated</span><strong>'+money(amount)+'</strong></div>';
  }
  async function load(){
   const r=await db.from("owner_financial_transactions").select("*").order("entry_date",{ascending:false}).order("created_at",{ascending:false}).limit(500);
   if(r.error){status.textContent="Could not load owner/tax records: "+r.error.message;return;}
   rows=r.data||[];
   const totals={owner_draw:0,tax_reserve:0,retained_earnings:0,owner_contribution:0,reimbursement:0,capital_return:0};
   rows.forEach(x=>totals[x.entry_type]=(totals[x.entry_type]||0)+Number(x.amount||0));
   metrics.innerHTML=[["Owner draws",totals.owner_draw],["Tax reserves recorded",totals.tax_reserve],["Retained earnings recorded",totals.retained_earnings],["Capital returned",totals.capital_return],["Contributions",totals.owner_contribution],["Reimbursements",totals.reimbursement]].map(x=>'<div class="bb-fin-metric"><span>'+x[0]+'</span><strong>'+money(x[1])+'</strong></div>').join("");
   status.textContent=rows.length+" financial entr"+(rows.length===1?"y":"ies")+" · totals reflect recorded entries only";
   rowsEl.innerHTML=rows.map(x=>'<tr><td>'+esc(x.entry_date)+'</td><td>'+esc(types[x.entry_type]||x.entry_type)+'</td><td>'+esc(x.owner_name||"—")+'</td><td>'+money(x.amount)+'</td><td>'+esc(x.payment_method||"—")+'</td><td>'+esc(x.notes||x.reference_note||"—")+'</td></tr>').join("")||'<tr><td colspan="6">No entries recorded yet.</td></tr>';
   renderOwnership();renderAllocation();
  }
  document.getElementById("bbProfitInput").addEventListener("input",renderAllocation);
  document.getElementById("bbShareSchedule").addEventListener("change",renderAllocation);
  document.getElementById("bbAddFinancialEntry").onclick=()=>{
   host.innerHTML='<div class="bb-modal-backdrop"><div class="bb-modal"><h2>Add financial entry</h2><form id="bbFinancialForm"><div class="bb-form-grid"><label class="bb-field"><span>Entry type *</span><select name="entry_type" required><option value="">Choose…</option><option value="owner_draw">Owner draw</option><option value="capital_return">Return of initial capital to Alex or Shawn</option><option value="tax_reserve">Tax reserve transfer</option><option value="retained_earnings">Retained earnings transfer</option><option value="owner_contribution">Owner contribution</option><option value="reimbursement">Reimbursement</option></select></label><label class="bb-field"><span>Owner name (if applicable)</span><input name="owner_name" maxlength="120" placeholder="David Roy, Alex, or Shawn"></label><label class="bb-field"><span>Date *</span><input name="entry_date" type="date" value="'+new Date().toISOString().slice(0,10)+'" required></label><label class="bb-field"><span>Amount *</span><input name="amount" type="number" min=".01" step=".01" required></label><label class="bb-field"><span>Payment method</span><select name="payment_method"><option value="">Choose…</option><option>Cash</option><option>Check</option><option>Bank transfer</option><option>Cash App</option><option>Venmo</option><option>Other</option></select></label><label class="bb-field"><span>Reference</span><input name="reference_note" maxlength="200"></label><label class="bb-field" style="grid-column:1/-1"><span>Notes</span><textarea name="notes"></textarea></label></div><div class="bb-modal-actions"><button type="button" class="refresh" id="bbFinancialCancel">Cancel</button><button class="bb-primary">Save entry</button></div><div class="bb-form-message"></div></form></div></div>';
   document.getElementById("bbFinancialCancel").onclick=()=>host.innerHTML="";
   document.getElementById("bbFinancialForm").onsubmit=async e=>{
    e.preventDefault();const f=e.currentTarget,b=f.querySelector("button.bb-primary"),msg=f.querySelector(".bb-form-message");b.disabled=true;
    const type=f.elements.namedItem("entry_type").value,owner=f.elements.namedItem("owner_name").value.trim(),amount=Number(f.elements.namedItem("amount").value);
    if((type==="owner_draw"||type==="owner_contribution"||type==="capital_return")&&!owner){msg.textContent="Enter the owner's name for this entry.";b.disabled=false;return;}
    if(type==="capital_return"){
     if(!["Alex","Shawn"].includes(owner)){msg.textContent="Capital repayment entries must be assigned to Alex or Shawn.";b.disabled=false;return;}
     const remaining=10000-byOwner(owner);
     if(amount>remaining+0.001){msg.textContent="This entry exceeds "+owner+"'s remaining $10,000 repayment target ("+money(Math.max(0,remaining))+").";b.disabled=false;return;}
    }
    const u=await db.auth.getUser();if(!u.data.user){msg.textContent="Your admin session expired. Sign in again.";b.disabled=false;return;}
    const payload={entry_type:type,owner_name:owner||null,entry_date:f.elements.namedItem("entry_date").value,amount:amount,payment_method:f.elements.namedItem("payment_method").value||null,reference_note:f.elements.namedItem("reference_note").value.trim()||null,notes:f.elements.namedItem("notes").value.trim()||null,created_by:u.data.user.id};
    const saved=await db.from("owner_financial_transactions").insert(payload);
    if(saved.error){msg.textContent=saved.error.message;b.disabled=false;return;}
    host.innerHTML="";await load();
   };
  };
  await load();
 }
 function styles(){const s=document.createElement("style");s.textContent='.bb-fin-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:10px;margin:16px 0}.bb-fin-metric{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:13px}.bb-fin-metric span{display:block;color:#64748b;font-size:11px}.bb-fin-metric strong{display:block;font-size:18px;margin-top:6px}.bb-tax-notice,.bb-allocation-box{background:#f8fafc;border:1px solid #dbe3ed;border-radius:9px;padding:16px;margin:14px 0}.bb-tax-notice p,.bb-allocation-box p,.bb-fin-desc{font-size:12px;line-height:1.55;color:#64748b;margin:6px 0 0}.bb-fin-subhead{font-size:15px;margin:22px 0 10px}.bb-owner-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}.bb-owner-card{border:1px solid #e2e8f0;border-radius:9px;padding:13px}.bb-owner-card>strong{display:block;margin-bottom:10px}.bb-owner-shares{display:grid;grid-template-columns:1fr auto;gap:6px;font-size:12px;color:#64748b}.bb-owner-shares b{color:#17202a}.bb-capital-progress{border:1px solid #e2e8f0;border-radius:9px;padding:14px;margin-top:12px}.bb-capital-row{display:flex;justify-content:space-between;gap:10px;font-size:12px;margin:7px 0}.bb-capital-track{height:8px;border-radius:10px;background:#e2e8f0;overflow:hidden;margin-bottom:12px}.bb-capital-track i{display:block;height:100%;background:#2563eb}.bb-capital-total{border-top:1px solid #e2e8f0;padding-top:12px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:12px}.bb-capital-total span,.bb-fin-footnote{color:#64748b}.bb-allocation-controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin:12px 0}.bb-allocation-controls label{font-size:12px;font-weight:700;color:#334155}.bb-allocation-controls input,.bb-allocation-controls select{display:block;width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:7px;margin-top:5px;font:inherit}.bb-allocation-results{border-top:1px solid #e2e8f0;padding-top:8px}.bb-allocation-row{display:flex;justify-content:space-between;padding:7px 0;font-size:13px}.bb-allocation-total{border-top:1px solid #cbd5e1;font-weight:700}.bb-fin-footnote{font-size:11px;line-height:1.5;margin-top:12px}';document.head.appendChild(s);}
 async function start(){styles();await mountOwnerDraw();window.BBPortalFinancesReady=true;}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();