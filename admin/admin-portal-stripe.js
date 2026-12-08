(function(){
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money = v => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(Number(v)||0);
  const pill = v => '<span class="pill">'+esc(String(v||"unknown").replace(/_/g," "))+'</span>';
  const section = document.getElementById("invoices");
  if (!section) return;
  const panel = section.querySelector(".panel");
  if (!panel) return;
  panel.innerHTML =
    '<div class="bb-module-head"><div><h2>Stripe invoices</h2><p>Create and email customer invoices through your live Stripe account. Customers can pay from the invoice email or your website’s Pay My Bill page.</p></div><div class="bb-actions"><button class="bb-primary" id="bbStripeCreate">+ Create invoice</button><button class="bb-small" id="bbStripeRefresh">Sync Stripe</button></div></div>'+
    '<div class="bb-metric-grid"><div class="bb-metric"><span>Stripe available balance</span><strong id="bbStripeAvailable">—</strong></div><div class="bb-metric"><span>Stripe pending balance</span><strong id="bbStripePending">—</strong></div><div class="bb-metric"><span>Invoices in portal</span><strong id="bbStripeInvoiceCount">—</strong></div></div>'+
    '<div class="bb-status" id="bbStripeStatus">Loading Stripe invoices…</div>'+
    '<div class="bb-table-wrap"><table class="bb-table"><thead><tr><th>Invoice #</th><th>Customer</th><th>Job</th><th>Total</th><th>Paid</th><th>Status</th><th>Stripe</th><th>Actions</th></tr></thead><tbody id="bbStripeRows"></tbody></table></div>'+
    '<div id="bbStripeModal"></div>'+
    '<p class="bb-note">Stripe balances are funds held in Stripe, not your Eastern Bank balance. Use Sync Stripe to refresh invoice/payment status and record confirmed Stripe payments in the portal. Stripe processing fees may be deducted from payouts.</p>';
  const status = document.getElementById("bbStripeStatus");
  const rowsEl = document.getElementById("bbStripeRows");
  const modalHost = document.getElementById("bbStripeModal");
  let invoices = [], jobs = [], customers = [];

  async function callStripe(body) {
    const result = await db.functions.invoke("stripe-invoice-admin", { body });
    if (result.error) throw new Error(result.data?.error || result.error.message || "Stripe request failed.");
    if (result.data?.error) throw new Error(result.data.error);
    return result.data || {};
  }

  async function loadBalance() {
    try {
      const b = await callStripe({action:"balance"});
      document.getElementById("bbStripeAvailable").textContent = money(b.available);
      document.getElementById("bbStripePending").textContent = money(b.pending);
    } catch (e) {
      document.getElementById("bbStripeAvailable").textContent = "Unavailable";
      document.getElementById("bbStripePending").textContent = "Unavailable";
    }
  }

  async function load() {
    status.textContent = "Loading invoice records…";
    const [ir,jr,cr] = await Promise.all([
      db.from("invoices").select("*").order("created_at",{ascending:false}).limit(200),
      db.from("jobs").select("id,job_number,title,description,customer_id,final_amount,quoted_amount").order("created_at",{ascending:false}).limit(300),
      db.from("customers").select("id,first_name,last_name,email,phone")
    ]);
    if (ir.error || jr.error || cr.error) {
      status.textContent = "Could not load invoice records: " + (ir.error || jr.error || cr.error).message;
      return;
    }
    invoices = ir.data || [];
    jobs = jr.data || [];
    customers = cr.data || [];
    const customerById = Object.fromEntries(customers.map(c=>[c.id,c]));
    const jobById = Object.fromEntries(jobs.map(j=>[j.id,j]));
    document.getElementById("bbStripeInvoiceCount").textContent = String(invoices.length);
    rowsEl.innerHTML = invoices.map(inv=>{
      const c = customerById[inv.customer_id] || {};
      const j = jobById[inv.job_id] || {};
      const customer = [c.first_name,c.last_name].filter(Boolean).join(" ") || c.email || "—";
      const link = inv.hosted_invoice_url ? '<a href="'+esc(inv.hosted_invoice_url)+'" target="_blank" rel="noopener">Open invoice</a>' : "—";
      const removable = !["paid","void"].includes(String(inv.status || "").toLowerCase()) && Number(inv.amount_paid || 0) <= 0;
      const action = removable ? '<button type="button" class="bb-small bbStripeRemove" data-invoice-id="'+esc(inv.id)+'">Remove Invoice</button>' : (String(inv.status || "").toLowerCase() === "void" ? '<span class="bb-note">Removed</span>' : "—");
      return '<tr><td>'+esc(inv.invoice_number || "Draft")+'</td><td>'+esc(customer)+'</td><td>'+esc(j.job_number || j.title || "—")+'</td><td>'+money(inv.total_amount)+'</td><td>'+money(inv.amount_paid)+'</td><td>'+pill(inv.status)+'</td><td>'+link+'</td><td>'+action+'</td></tr>';
    }).join("") || '<tr><td colspan="8">No invoices have been created yet.</td></tr>';
    status.textContent = invoices.length + " invoice record(s) · Last refreshed " + new Date().toLocaleString();
  }

  function openCreate() {
    const availableJobs = jobs.filter(j=>j.customer_id && !invoices.some(i=>i.job_id===j.id));
    const customerOptions = customers.map(c=>{
      const name = [c.first_name,c.last_name].filter(Boolean).join(" ");
      return '<option value="'+esc(c.id)+'">'+esc(name || "Customer")+" · "+esc(c.email || "No email")+'</option>';
    }).join("");
    const jobOptions = availableJobs.map(j=>{
      const c = customers.find(x=>x.id===j.customer_id) || {};
      const name = [c.first_name,c.last_name].filter(Boolean).join(" ") || c.email || "Customer";
      return '<option value="'+esc(j.id)+'">'+esc((j.job_number || j.title || "Job")+" · "+name)+'</option>';
    }).join("");
    modalHost.innerHTML = '<div class="bb-modal-backdrop"><div class="bb-modal"><div class="bb-module-head"><h2>Create Stripe invoice</h2><button class="bb-small" type="button" id="bbStripeClose">Close</button></div>'+
      '<p style="font-size:12px;color:#64748b;margin:8px 0 14px">Choose a customer and optionally link a job. Stripe will create the invoice, generate its payment page, and email it to the customer. The customer can also use Pay My Bill on your website.</p>'+
      '<form id="bbStripeForm"><div class="bb-form-grid">'+
      '<label class="bb-field"><span>Customer *</span><select name="customer_id" required><option value="">Choose a customer…</option>'+customerOptions+'</select></label>'+
      '<label class="bb-field"><span>Related job (optional)</span><select name="job_id"><option value="">No job link — standalone invoice</option>'+jobOptions+'</select></label>'+
      '<label class="bb-field"><span>Invoice amount ($) *</span><input name="amount" type="number" min="0.01" max="100000" step="0.01" required></label>'+
      '<label class="bb-field" style="grid-column:1/-1"><span>Invoice description</span><textarea name="description" rows="3" placeholder="Describe the completed service"></textarea></label>'+
      '</div><p class="bb-note">Invoices are sent in live mode. Verify the customer email and amount before submitting. A job can have one linked invoice; standalone invoices can be created without a job.</p>'+
      '<div class="bb-modal-actions"><button type="button" class="bb-small" id="bbStripeCancel">Cancel</button><button class="bb-primary" id="bbStripeSubmit">Create &amp; email invoice</button></div><div class="bb-form-message" id="bbStripeFormMessage"></div></form></div></div>';
    document.getElementById("bbStripeClose").onclick = ()=>modalHost.innerHTML="";
    document.getElementById("bbStripeCancel").onclick = ()=>modalHost.innerHTML="";
    const form = document.getElementById("bbStripeForm");
    const customerSelect = form.elements.customer_id;
    const jobSelect = form.elements.job_id;
    const amountInput = form.elements.amount;
    const descInput = form.elements.description;
    jobSelect.addEventListener("change",()=>{
      const j = jobs.find(x=>x.id===jobSelect.value);
      if (!j) return;
      customerSelect.value = j.customer_id || "";
      amountInput.value = j.final_amount != null ? j.final_amount : (j.quoted_amount != null ? j.quoted_amount : "");
      descInput.value = j.title || j.description || "BB Services LLC service";
    });
    if (!customers.length) {
      document.getElementById("bbStripeFormMessage").textContent = "Add a customer record before creating an invoice.";
      document.getElementById("bbStripeSubmit").disabled = true;
    }
    form.onsubmit = async e=>{
      e.preventDefault();
      const button = document.getElementById("bbStripeSubmit");
      const message = document.getElementById("bbStripeFormMessage");
      button.disabled = true;
      message.textContent = "Creating invoice in Stripe and sending it to the customer…";
      try {
        const result = await callStripe({customer_id:customerSelect.value,job_id:jobSelect.value || null,amount:Number(amountInput.value),description:descInput.value.trim()});
        message.textContent = "Invoice "+(result.invoice_number || "")+" created and emailed. Refreshing invoice records…";
        await load();
        if (result.hosted_invoice_url) {
          message.innerHTML = 'Invoice created and emailed. <a href="'+esc(result.hosted_invoice_url)+'" target="_blank" rel="noopener">Open customer payment page</a>.';
        }
        button.disabled = false;
      } catch (error) {
        message.textContent = "Invoice creation failed: " + (error.message || "Unknown error");
        button.disabled = false;
      }
    };
  }

  rowsEl.addEventListener("click", async event => {
    const button = event.target.closest(".bbStripeRemove");
    if (!button) return;
    const invoice = invoices.find(item => item.id === button.dataset.invoiceId);
    if (!invoice) return;
    const number = invoice.invoice_number || "this invoice";
    const confirmed = window.confirm("Remove " + number + "? This will void the unpaid Stripe invoice so the customer can no longer pay it. The record will remain in the admin portal marked Voided for bookkeeping.");
    if (!confirmed) return;
    button.disabled = true;
    status.textContent = "Voiding " + number + " in Stripe…";
    try {
      await callStripe({action:"remove_invoice",invoice_id:invoice.id});
      await load();
      status.textContent = number + " was voided and marked as removed.";
    } catch (error) {
      status.textContent = "Could not remove invoice: " + (error.message || "Unknown error");
      button.disabled = false;
    }
  });

  document.getElementById("bbStripeCreate").onclick = openCreate;
  document.getElementById("bbStripeRefresh").onclick = async ()=>{
    const button = document.getElementById("bbStripeRefresh");
    button.disabled = true;
    status.textContent = "Syncing invoice and payment status from Stripe…";
    try {
      const result = await callStripe({action:"sync"});
      await Promise.all([load(),loadBalance()]);
      status.textContent = "Stripe sync complete. " + Number(result.updated||0) + " invoice(s) checked.";
    } catch (error) {
      status.textContent = "Stripe sync failed: " + (error.message || "Unknown error");
    } finally { button.disabled = false; }
  };

  Promise.all([load(),loadBalance()]).catch(e=>{status.textContent="Stripe portal could not initialize: "+(e.message||e);});
})();