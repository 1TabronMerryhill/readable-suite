/* Readable Financial & Operations Management — inquiry form.
   Human fit review only: the submission creates one inquiry in the
   box-native intake queue. It does not establish an engagement,
   grant data access, or authorize payment. Draft autosaves to this
   browser only (localStorage "readable-rfom"); submission POSTs
   {form_id:"rfom-inquiry", fields} to the suite intake path. */
(function () {
  var REQUIRED = ["contact_name", "email", "business_name", "service_interest",
    "problem", "accounting_system", "book_condition", "payroll_present",
    "start_timing"];
  var DRAFT_KEY = "readable-rfom";

  var form = document.getElementById("rfom-form");
  if (!form) return;
  var complete = document.getElementById("rfom-complete");
  var submitBtn = document.getElementById("rfom-submit");
  var statusEl = document.getElementById("rfom-status");
  var saveTimer = null;

  function fieldEl(name) { return form.querySelector('[name="' + name + '"]'); }
  function value(name) {
    var el = fieldEl(name);
    if (!el) return "";
    if (el.type === "checkbox") return el.checked;
    return el.value;
  }
  function collect() {
    var fields = {};
    Array.prototype.forEach.call(form.querySelectorAll("[name]"), function (el) {
      fields[el.name] = el.type === "checkbox" ? el.checked : el.value;
    });
    return fields;
  }

  /* ---- draft autosave (local only) ---- */
  function saveDraft() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify(collect())); } catch (e) {}
    }, 350);
  }
  function restoreDraft() {
    try {
      var raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      Object.keys(data).forEach(function (k) {
        var el = fieldEl(k);
        if (!el) return;
        if (el.type === "checkbox") el.checked = !!data[k];
        else el.value = data[k];
      });
    } catch (e) {}
  }

  /* ---- validation (mirrors the intake's required set) ---- */
  function validate() {
    var bad = [];
    REQUIRED.forEach(function (name) {
      var v = value(name);
      if (typeof v !== "string" || v.trim() === "") bad.push(name);
    });
    var em = String(value("email") || "");
    if (em && !/^\S+@\S+\.\S+$/.test(em) && bad.indexOf("email") === -1) bad.push("email");
    if (!value("consent")) bad.push("consent");
    form.querySelectorAll(".field.invalid").forEach(function (w) { w.classList.remove("invalid"); });
    bad.forEach(function (name) {
      var el = fieldEl(name);
      var w = el ? el.closest(".field") : null;
      if (w) w.classList.add("invalid");
    });
    return bad.length === 0;
  }

  form.addEventListener("input", saveDraft);
  form.addEventListener("change", saveDraft);

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!validate()) {
      statusEl.textContent = "Please complete the required fields and the confirmation.";
      return;
    }
    submitBtn.disabled = true;
    var original = submitBtn.textContent;
    submitBtn.textContent = "Submitting…";
    statusEl.textContent = "";
    fetch("/.netlify/functions/intake", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ form_id: "rfom-inquiry", fields: collect() })
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, body: j }; }); })
      .then(function (res) {
        if (res.ok && res.body && res.body.ok) {
          try { localStorage.removeItem(DRAFT_KEY); } catch (err) {}
          var f = collect();
          document.getElementById("rfom-complete-business").textContent = String(f.business_name || "Your business");
          document.getElementById("rfom-complete-ref").textContent = (res.body && res.body.record_id) || "RECEIVED";
          form.hidden = true;
          complete.hidden = false;
          complete.scrollIntoView({ behavior: "smooth", block: "start" });
        } else {
          statusEl.textContent = "Something went wrong submitting the form. Please try again, or email tabron@tabronmerryhill.com.";
        }
      })
      .catch(function () {
        statusEl.textContent = "Something went wrong submitting the form. Please try again, or email tabron@tabronmerryhill.com.";
      })
      .finally(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = original;
      });
  });

  restoreDraft();
})();
