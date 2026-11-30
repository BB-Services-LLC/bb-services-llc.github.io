(function(){
 const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const money=v=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(Number(v)||0);
 async function mountOwnerDraw(){
  const section=document.getElementById("tax-draw"); if(!section)return;
  const panel=section.querySelector(".panel"); if(!panel)return;
  panel.innerHTML='<div class="bb-module-head"><div><h2>Tax reserve & owner distribution ledger</h2><p>Record money moved into tax reserves, retained earnings, and owner-related transactions. Entries are manual records; they do not move money at your bank.</p></div><button class="bb-primary" id="bbAddFinancialEntry">+ Add entry</button></div><div class="bb-status" id="bbFinancialStatus">Loading financial records…</div><div class="bb-fin-metrics" id="bbFinancialMetrics"></div><div class="bb-table-wrap"><table class="bb-table"><thead><tr><th>Date</th><th>Type</th><th>Owner</th><th>Amount</th><th>Method</th><th>Notes</th></tr></thead><tbody id="bbFinancialRows"></tbody></table></div><div id="bbFinancialModal"></div>';
  const status=document.getElementById("bbFinancialStatus"),rowsEl=document.getElementById("bbFinancialRows"),metrics=document.getElementById("bbFinancialMetrics"),host=document.getElementById("bbFinancialModal");
  let rows=[];
  const types={owner_draw:"Owner draw",tax_reserve:"Tax reserve",retained_earnings:"Retained earnings",owner_contribution:"Owner contribution",reimbursement:"Reimbursement"};
  async function load(){
   const r=await db.from("owner_financial_transactions").select("*").order("entry_date",{ascending:false}).order("created_at",{ascending:false}).limit(500);
   if(r.error){status.textContent="Could not load owner/tax records: "+r.error.message;return;}
   rows=r.data||[];
   const totals={owner_draw:0,tax_reserve:0,retained_earnings:0,owner_contribution:0,reimbursement:0};
   rows.forEach(x=>totals[x.entry_type]=(totals[x.entry_type]||0)+Number(x.amount||0));
   metrics.innerHTML=[["Owner draws",totals.owner_draw],["Tax reserves recorded",totals.tax_reserve],["Retained earnings recorded",totals.retained_earnings],["Contributions",totals.owner_contribution],["Reimbursements",totals.reimbursement]].map(x=>'<div class="bb-fin-metric"><span>'+x[0]+'</span><strong>'+money(x[1])+'</strong></div>').join("");
   status.textContent=rows.length+" financial entr"+(rows.length===1?"y":"ies")+" · totals reflect recorded entries only";
   rowsEl.innerHTML=rows.map(x=>'<tr><td>'+esc(x.entry_date)+'</td><td>'+esc(types[x.entry_type]||x.entry_type)+'</td><td>'+esc(x.owner_name||"—")+'</td><td>'+money(x.amount)+'</td><td>'+esc(x.payment_method||"—")+'</td><td>'+esc(x.notes||x.reference_note||"—")+'</td></tr>').join("")||'<tr><td colspan="6">No entries recorded yet.</td></tr>';
  }
  document.getElementById("bbAddFinancialEntry").onclick=()=>{
   host.innerHTML='<div class="bb-modal-backdrop"><div class="bb-modal"><h2>Add financial entry</h2><form id="bbFinancialForm"><div class="bb-form-grid"><label class="bb-field"><span>Entry type *</span><select name="entry_type" required><option value="">Choose…</option><option value="owner_draw">Owner draw</option><option value="tax_reserve">Tax reserve</option><option value="retained_earnings">Retained earnings</option><option value="owner_contribution">Owner contribution</option><option value="reimbursement">Reimbursement</option></select></label><label class="bb-field"><span>Owner name (if applicable)</span><input name="owner_name" maxlength="120"></label><label class="bb-field"><span>Date *</span><input name="entry_date" type="date" value="'+new Date().toISOString().slice(0,10)+'" required></label><label class="bb-field"><span>Amount *</span><input name="amount" type="number" min=".01" step=".01" required></label><label class="bb-field"><span>Payment method</span><select name="payment_method"><option value="">Choose…</option><option>Cash</option><option>Check</option><option>Bank transfer</option><option>Cash App</option><option>Venmo</option><option>Other</option></select></label><label class="bb-field"><span>Reference</span><input name="reference_note" maxlength="200"></label><label class="bb-field" style="grid-column:1/-1"><span>Notes</span><textarea name="notes"></textarea></label></div><div class="bb-modal-actions"><button type="button" class="refresh" id="bbFinancialCancel">Cancel</button><button class="bb-primary">Save entry</button></div><div class="bb-form-message"></div></form></div></div>';
   document.getElementById("bbFinancialCancel").onclick=()=>host.innerHTML="";
   document.getElementById("bbFinancialForm").onsubmit=async e=>{
    e.preventDefault();const f=e.currentTarget,b=f.querySelector("button.bb-primary"),msg=f.querySelector(".bb-form-message");b.disabled=true;
    const type=f.entry_type.value,owner=f.owner_name.value.trim();
    if((type==="owner_draw"||type==="owner_contribution")&&!owner){msg.textContent="Enter the owner's name for an owner draw or contribution.";b.disabled=false;return;}
    const u=await db.auth.getUser();const payload={entry_type:type,owner_name:owner||null,entry_date:f.entry_date.value,amount:Number(f.amount.value),payment_method:f.payment_method.value||null,reference_note:f.reference_note.value.trim()||null,notes:f.notes.value.trim()||null,created_by:u.data.user.id};
    const saved=await db.from("owner_financial_transactions").insert(payload);
    if(saved.error){msg.textContent=saved.error.message;b.disabled=false;return;}
    host.innerHTML="";await load();
   };
  };
  await load();
 }
 function styles(){const s=document.createElement("style");s.textContent='.bb-fin-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:10px;margin:16px 0}.bb-fin-metric{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:13px}.bb-fin-metric span{display:block;color:#64748b;font-size:11px}.bb-fin-metric strong{display:block;font-size:18px;margin-top:6px}';document.head.appendChild(s);}
 async function start(){styles();await mountOwnerDraw();}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();