/* Readable Trust Audit — 5-step application wizard.
   Mirrors the governed intake form: draft autosaves to this browser only
   (localStorage "readable-audit"); submission POSTs {form_id:"trust-audit",
   fields} to the suite intake function, which writes one Applicants record. */
(function () {
  var TITLES = ["Business identity", "Public presence", "What should be known", "Evidence & disclosure", "Review & attest"];
  var REQUIRED = [
    ["business", "website", "industry", "region"],
    ["contact", "role", "email", "content"],
    ["offering", "audience", "area", "facts"],
    ["evidence"],
    ["accurate", "verify", "terms"]
  ];
  var DRAFT_KEY = "readable-audit";

  var form = document.getElementById("ta-form");
  if (!form) return;
  var wizard = document.getElementById("ta-wizard");
  var complete = document.getElementById("ta-complete");
  var steps = Array.prototype.slice.call(form.querySelectorAll(".ta-step"));
  var tabs = Array.prototype.slice.call(document.querySelectorAll("#ta-tabs button"));
  var stepLabel = document.getElementById("ta-step-label");
  var stepTitle = document.getElementById("ta-step-title");
  var progressBar = document.getElementById("ta-progress-bar");
  var saveWrap = document.getElementById("ta-save");
  var saveText = document.getElementById("ta-save-text");
  var backBtn = document.getElementById("ta-back");
  var nextBtn = document.getElementById("ta-next");
  var submitBtn = document.getElementById("ta-submit");
  var errorEl = document.getElementById("ta-error");
  var attestError = document.getElementById("ta-attest-error");
  var current = 0;
  var saveTimer = null;

  function fieldEl(name) { return form.querySelector('[name="' + name + '"]'); }
  function fieldWrap(name) {
    var el = fieldEl(name);
    return el ? el.closest(".field") : null;
  }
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
    fields.consent = !!(fields.accurate && fields.verify && fields.terms);
    return fields;
  }

  /* ---- draft autosave (local only) ---- */
  function markSaving() {
    saveWrap.classList.remove("saved");
    saveText.textContent = "Saving…";
  }
  function markSaved() {
    saveWrap.classList.add("saved");
    saveText.textContent = "Draft saved";
  }
  function saveDraft() {
    markSaving();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify(collect())); } catch (e) {}
      markSaved();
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
      markSaved();
    } catch (e) {}
  }

  /* ---- validation (mirrors the live form's per-step required sets) ---- */
  function validate(step) {
    var bad = [];
    REQUIRED[step].forEach(function (name) {
      if (step === 4) {
        if (!value(name)) bad.push(name);
        return;
      }
      var v = value(name);
      if (typeof v !== "string" || v.trim() === "") bad.push(name);
    });
    if (step === 1) {
      var em = String(value("email") || "");
      if (em && !/^\S+@\S+\.\S+$/.test(em) && bad.indexOf("email") === -1) bad.push("email");
    }
    // paint
    steps[step].querySelectorAll(".field.invalid").forEach(function (w) { w.classList.remove("invalid"); });
    bad.forEach(function (name) {
      var w = fieldWrap(name);
      if (w) w.classList.add("invalid");
    });
    if (step === 4) {
      ["accurate", "verify", "terms"].forEach(function (name) {
        var lab = document.getElementById("ta-check-" + name);
        if (lab) lab.classList.toggle("bad", bad.indexOf(name) !== -1);
      });
      attestError.hidden = bad.length === 0;
    }
    return bad.length === 0;
  }

  /* ---- step display ---- */
  function fillReview() {
    var f = collect();
    function set(id, txt) { var el = document.getElementById(id); if (el) el.textContent = txt || "—"; }
    set("ta-sum-business", String(f.business || ""));
    set("ta-sum-business-sub", [f.industry, f.region].filter(Boolean).join(" · "));
    set("ta-sum-contact", String(f.contact || ""));
    set("ta-sum-contact-sub", [f.role, f.email].filter(Boolean).join(" · "));
    set("ta-sum-offering", String(f.offering || "").slice(0, 75));
    set("ta-sum-audience", String(f.audience || ""));
    var links = String(f.evidence || "").split("\n").filter(function (s) { return s.trim(); }).length;
    set("ta-sum-evidence", links + " source link(s)");
  }
  function showStep(n) {
    current = Math.max(0, Math.min(4, n));
    steps.forEach(function (s, i) { s.hidden = i !== current; });
    stepLabel.textContent = "Step " + (current + 1) + " of 5";
    stepTitle.textContent = TITLES[current];
    progressBar.style.width = ((current + 1) * 20) + "%";
    tabs.forEach(function (t, i) {
      t.disabled = i > current;
      t.classList.toggle("active", i === current);
      t.classList.toggle("done", i < current);
      var icon = t.querySelector("i");
      if (icon) icon.textContent = i < current ? "✓" : "0" + (i + 1);
    });
    backBtn.disabled = current === 0;
    nextBtn.hidden = current === 4;
    submitBtn.hidden = current !== 4;
    errorEl.hidden = true;
    if (current === 4) fillReview();
    var card = form.closest(".form-card");
    if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---- events ---- */
  form.addEventListener("input", saveDraft);
  form.addEventListener("change", saveDraft);
  backBtn.addEventListener("click", function () { errorEl.hidden = true; showStep(current - 1); });
  nextBtn.addEventListener("click", function () {
    if (validate(current)) showStep(current + 1);
    else { errorEl.textContent = "Please complete the required fields on this step."; errorEl.hidden = false; }
  });
  document.querySelectorAll("[data-goto]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var target = parseInt(btn.getAttribute("data-goto"), 10);
      if (target <= current) showStep(target);
    });
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!validate(4)) { attestError.hidden = false; return; }
    submitBtn.disabled = true;
    var original = submitBtn.textContent;
    submitBtn.textContent = "Submitting…";
    errorEl.hidden = true;
    fetch("/.netlify/functions/intake", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ form_id: "trust-audit", fields: collect() })
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, body: j }; }); })
      .then(function (res) {
        if (res.ok && res.body && res.body.ok) {
          try { localStorage.removeItem(DRAFT_KEY); } catch (err) {}
          var f = collect();
          document.getElementById("ta-complete-business").textContent = String(f.business || "Your business");
          document.getElementById("ta-complete-ref").textContent = (res.body && res.body.record_id) || "RECEIVED";
          wizard.hidden = true;
          complete.hidden = false;
          complete.scrollIntoView({ behavior: "smooth", block: "start" });
        } else {
          errorEl.textContent = "Something went wrong submitting the form. Please try again, or email tabron@tabronmerryhill.com.";
          errorEl.hidden = false;
        }
      })
      .catch(function () {
        errorEl.textContent = "Something went wrong submitting the form. Please try again, or email tabron@tabronmerryhill.com.";
        errorEl.hidden = false;
      })
      .finally(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = original;
      });
  });

  var reviewBtn = document.getElementById("ta-review-answers");
  if (reviewBtn) reviewBtn.addEventListener("click", function () {
    complete.hidden = true;
    wizard.hidden = false;
    showStep(4);
  });
  var overBtn = document.getElementById("ta-start-over");
  if (overBtn) overBtn.addEventListener("click", function () {
    try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
    form.reset();
    complete.hidden = true;
    wizard.hidden = false;
    showStep(0);
  });

  /* ---- paid redirect banner ---- */
  if (/[?&]paid=1(&|$)/.test(window.location.search)) {
    var banner = document.getElementById("ta-paid-banner");
    if (banner) banner.hidden = false;
  }

  restoreDraft();
  showStep(0);
})();
