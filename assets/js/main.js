"use strict";

(() => {
  const prefix = "nexcent.local.v1.";
  const typeLabels = {
    membership: "Membership organisations",
    associations: "National associations",
    clubs: "Clubs and groups",
  };
  const load = (key, fallback) => {
    try {
      const value = JSON.parse(localStorage.getItem(prefix + key));
      return value === null ? fallback : value;
    } catch {
      return fallback;
    }
  };
  const save = (key, value) => {
    try {
      localStorage.setItem(prefix + key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  };
  const remove = (key) => {
    try {
      localStorage.removeItem(prefix + key);
      return true;
    } catch {
      return false;
    }
  };
  const feedback = (element, message, error = false) => {
    if (!element) return;
    element.textContent = message;
    element.dataset.error = String(error);
  };
  const downloadText = (filename, content) => {
    const url = URL.createObjectURL(
      new Blob([content], { type: "text/plain;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const validProfile = (profile) =>
    Boolean(
      profile &&
        typeof profile === "object" &&
        ["name", "organisation", "email"].every(
          (key) => typeof profile[key] === "string" && profile[key].trim(),
        ) &&
        Object.hasOwn(typeLabels, profile.type) &&
        Number.isInteger(profile.size) &&
        profile.size >= 0,
    );
  const profileText = (profile) =>
    `Nexcent community planning workspace\n\nName: ${profile.name}\nOrganisation: ${profile.organisation}\nEmail: ${profile.email}\nCommunity type: ${typeLabels[profile.type]}\nApproximate members: ${profile.size}\n`;

  const newsletter = document.querySelector("[data-newsletter]");
  if (newsletter) {
    const emailField = newsletter.querySelector("input");
    const oldEmail = load("newsletter", "");
    if (typeof oldEmail === "string") emailField.value = oldEmail;
    newsletter.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!newsletter.reportValidity()) return;
      const stored = save("newsletter", emailField.value.trim());
      feedback(
        document.querySelector("[data-newsletter-status]"),
        stored
          ? "Email preference saved on this device. No mailing service is connected."
          : "Browser storage is unavailable. No mailing service is connected.",
        !stored,
      );
    });
  }

  document.querySelectorAll("[data-share]").forEach((button) => {
    button.addEventListener("click", () => {
      const field = document.querySelector("#shareUrl");
      field.value = location.href;
      feedback(document.querySelector("#copyStatus"), "");
      bootstrap.Modal.getOrCreateInstance(
        document.querySelector("#shareModal"),
      ).show();
    });
  });
  document
    .querySelector("[data-copy-link]")
    ?.addEventListener("click", async () => {
      const field = document.querySelector("#shareUrl");
      const status = document.querySelector("#copyStatus");
      try {
        if (!navigator.clipboard?.writeText)
          throw new Error("Clipboard unavailable");
        await navigator.clipboard.writeText(field.value);
        feedback(status, "Link copied.");
      } catch {
        field.focus();
        field.select();
        try {
          const copied = document.execCommand("copy");
          feedback(
            status,
            copied
              ? "Link copied."
              : "Use Ctrl+C or Command+C to copy the selected link.",
            !copied,
          );
        } catch {
          feedback(
            status,
            "Use Ctrl+C or Command+C to copy the selected link.",
            true,
          );
        }
      }
    });
  document
    .querySelectorAll("[data-print]")
    .forEach((button) =>
      button.addEventListener("click", () => window.print()),
    );

  const blogSearch = document.querySelector("[data-blog-search]");
  if (blogSearch) {
    const cards = [...document.querySelectorAll("[data-blog-card]")];
    const buttons = [...document.querySelectorAll("[data-blog-filter]")];
    let category = "all";
    const filter = () => {
      const terms = blogSearch.value
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      let count = 0;
      cards.forEach((card) => {
        const match =
          (category === "all" || card.dataset.category === category) &&
          terms.every((term) => card.dataset.search.includes(term));
        card.hidden = !match;
        if (match) count += 1;
      });
      buttons.forEach((button) =>
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.blogFilter === category),
        ),
      );
      document.querySelector("[data-blog-count]").textContent =
        `${count} ${count === 1 ? "article" : "articles"} found`;
      document.querySelector("[data-blog-empty]").hidden = count !== 0;
    };
    blogSearch.addEventListener("input", filter);
    buttons.forEach((button) =>
      button.addEventListener("click", () => {
        category = button.dataset.blogFilter;
        filter();
      }),
    );
    filter();
  }

  document.querySelectorAll("[data-checklist]").forEach((panel) => {
    const key = `checklist.${panel.dataset.checklist}`;
    const tasks = [...panel.querySelectorAll("[data-task]")];
    const stored = load(key, []);
    const active = new Set(
      Array.isArray(stored)
        ? stored.filter((item) => typeof item === "string")
        : [],
    );
    const status = panel.querySelector("[data-check-status]");
    const update = () => {
      const count = tasks.filter((input) => input.checked).length;
      const percent = Math.round((count / tasks.length) * 100);
      const bar = panel.querySelector(".progress-bar");
      const progress = panel.querySelector(".progress");
      const label = panel.querySelector("[data-progress-label]");
      if (bar) bar.style.width = `${percent}%`;
      if (progress) progress.setAttribute("aria-valuenow", String(percent));
      if (label) label.textContent = `${count} of ${tasks.length}`;
      return count;
    };
    tasks.forEach((input) => {
      input.checked = active.has(input.dataset.task);
      input.addEventListener("change", () => {
        if (input.checked) active.add(input.dataset.task);
        else active.delete(input.dataset.task);
        const count = update();
        const ok = save(key, [...active]);
        feedback(
          status,
          `${count} of ${tasks.length} tasks complete.${ok ? "" : " Browser storage is unavailable."}`,
          !ok,
        );
      });
    });
    update();
    panel
      .querySelector("[data-reset-checklist]")
      .addEventListener("click", () => {
        active.clear();
        tasks.forEach((task) => {
          task.checked = false;
        });
        const ok = remove(key);
        update();
        feedback(
          status,
          ok ? "Checklist reset." : "Checklist reset for this page only.",
          !ok,
        );
      });
    panel
      .querySelector("[data-download-checklist]")
      .addEventListener("click", () => {
        const title =
          panel.dataset.checklist === "product"
            ? "Community planning toolkit"
            : `${typeLabels[panel.dataset.checklist]} planning checklist`;
        const lines = tasks.map(
          (input) =>
            `${input.checked ? "[x]" : "[ ]"} ${input.closest("label").querySelector("strong").textContent.trim()}`,
        );
        downloadText(
          "Nexcent_Planning_Checklist.txt",
          `Nexcent — ${title}\n\n${lines.join("\n")}\n\nCompleted: ${update()} of ${tasks.length}\n`,
        );
      });
  });

  const budgetForm = document.querySelector("[data-budget]");
  if (budgetForm) {
    const result = budgetForm.querySelector("[data-budget-result]");
    let report = "";
    budgetForm.addEventListener("input", () => {
      report = "";
      result.hidden = true;
    });
    budgetForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!budgetForm.reportValidity()) return;
      const data = new FormData(budgetForm);
      const members = Number(data.get("members"));
      const fee = Number(data.get("fee"));
      const fixed = Number(data.get("fixed"));
      const variable = Number(data.get("variable"));
      const currency = String(data.get("currency"));
      if (
        ![members, fee, fixed, variable].every(
          (value) => Number.isFinite(value) && value >= 0,
        ) ||
        !Number.isInteger(members) ||
        !["BDT", "USD", "GBP", "EUR"].includes(currency)
      )
        return;
      const income = members * fee;
      const costs = fixed + members * variable;
      const balance = income - costs;
      const format = new Intl.NumberFormat("en", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      });
      const money = (value) => format.format(value);
      result.querySelector("[data-balance]").textContent = money(balance);
      result.querySelector("[data-income]").textContent = money(income);
      result.querySelector("[data-costs]").textContent = money(costs);
      result.querySelector("[data-per-member]").textContent = members
        ? money(balance / members)
        : "Not applicable";
      report = `Nexcent annual budget estimate\n\nCurrency: ${currency}\nExpected paying members: ${members}\nAnnual fee per member: ${money(fee)}\nFixed costs: ${money(fixed)}\nCost per member: ${money(variable)}\n\nMembership income: ${money(income)}\nTotal costs: ${money(costs)}\nEstimated annual balance: ${money(balance)}\nBalance per member: ${members ? money(balance / members) : "Not applicable"}\n\nThis calculation uses your own assumptions and is not a vendor quotation.\n`;
      result.hidden = false;
    });
    budgetForm
      .querySelector("[data-download-budget]")
      .addEventListener("click", () => {
        if (report) downloadText("Nexcent_Budget_Estimate.txt", report);
      });
  }

  const registerForm = document.querySelector("[data-register]");
  if (registerForm) {
    const params = new URLSearchParams(location.search);
    const type = params.get("type");
    const existing = load("profile", null);
    if (params.get("edit") === "true" && validProfile(existing)) {
      Object.entries(existing).forEach(([key, value]) => {
        const field = registerForm.elements.namedItem(key);
        if (field) field.value = String(value);
      });
      registerForm.querySelector("#localAgreement").checked = true;
      registerForm.querySelector("h2").textContent =
        "Update your local workspace";
      registerForm.querySelector("button[type=submit]").textContent =
        "Save changes";
    } else if (Object.hasOwn(typeLabels, type))
      registerForm.elements.namedItem("type").value = type;
    registerForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!registerForm.reportValidity()) return;
      const data = new FormData(registerForm);
      const profile = {
        name: String(data.get("name")).trim(),
        organisation: String(data.get("organisation")).trim(),
        email: String(data.get("email")).trim(),
        type: String(data.get("type")),
        size: Number(data.get("size")),
      };
      const status = registerForm.querySelector("[data-register-status]");
      if (!validProfile(profile)) {
        feedback(
          status,
          "Enter valid organisation details and a community type.",
          true,
        );
        return;
      }
      if (!save("profile", profile)) {
        feedback(
          status,
          "Browser storage is unavailable. Download a copy of your details instead.",
          true,
        );
        downloadText("Nexcent_Workspace.txt", profileText(profile));
        return;
      }
      location.href = "login.html?created=true";
    });
  }

  const workspace = document.querySelector("[data-workspace]");
  if (workspace) {
    const status = workspace.querySelector("[data-workspace-status]");
    const empty = workspace.querySelector("[data-workspace-empty]");
    const details = workspace.querySelector("[data-workspace-details]");
    const confirmation = workspace.querySelector("[data-remove-confirm]");
    let profile = load("profile", null);
    const render = () => {
      const valid = validProfile(profile);
      empty.hidden = valid;
      details.hidden = !valid;
      confirmation.hidden = true;
      if (valid) {
        const values = { ...profile, typeLabel: typeLabels[profile.type] };
        workspace.querySelectorAll("[data-profile]").forEach((element) => {
          element.textContent = String(values[element.dataset.profile] ?? "");
        });
      }
    };
    render();
    if (
      validProfile(profile) &&
      new URLSearchParams(location.search).get("created") === "true"
    )
      feedback(status, "Your workspace is saved on this device.");
    workspace
      .querySelector("[data-download-profile]")
      .addEventListener("click", () => {
        if (validProfile(profile))
          downloadText("Nexcent_Workspace.txt", profileText(profile));
      });
    workspace
      .querySelector("[data-edit-profile]")
      .addEventListener("click", () => {
        location.href = "register.html?edit=true";
      });
    workspace
      .querySelector("[data-remove-profile]")
      .addEventListener("click", () => {
        confirmation.hidden = false;
        confirmation.querySelector("button").focus();
      });
    workspace
      .querySelector("[data-cancel-remove]")
      .addEventListener("click", () => {
        confirmation.hidden = true;
        workspace.querySelector("[data-remove-profile]").focus();
      });
    workspace
      .querySelector("[data-confirm-remove]")
      .addEventListener("click", () => {
        if (remove("profile")) {
          profile = null;
          render();
          feedback(status, "Workspace removed.");
        } else
          feedback(
            status,
            "Unable to remove the saved workspace. Clear browser site data instead.",
            true,
          );
      });
  }

  const contact = document.querySelector("[data-contact]");
  if (contact) {
    let message = "";
    const result = contact.querySelector("[data-contact-result]");
    const status = contact.querySelector("[data-contact-status]");
    contact.addEventListener("input", () => {
      message = "";
      result.hidden = true;
      feedback(status, "");
    });
    contact.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!contact.reportValidity()) return;
      const values = new FormData(contact);
      const name = String(values.get("contactName")).trim();
      const subject = String(values.get("subject")).trim();
      const enquiry = String(values.get("message")).trim();
      if (!name || !subject || enquiry.length < 10) {
        feedback(
          status,
          "Enter your name, subject and a message of at least 10 characters.",
          true,
        );
        return;
      }
      message = `Nexcent community enquiry\n\nFrom: ${name}\nEmail: ${String(values.get("contactEmail")).trim()}\nSubject: ${subject}\n\n${enquiry}\n`;
      result.hidden = false;
      result.querySelector("button").focus();
    });
    contact
      .querySelector("[data-download-message]")
      .addEventListener("click", () => {
        if (message) downloadText("Nexcent_Enquiry.txt", message);
      });
  }

  if (document.querySelector("[data-status-list]")) {
    const setStatus = (selector, available, yes, no) => {
      const element = document.querySelector(selector);
      element.textContent = available ? yes : no;
      element.classList.toggle("unavailable", !available);
    };
    let storage = false;
    try {
      const key = prefix + "storage-test";
      localStorage.setItem(key, "ok");
      storage = localStorage.getItem(key) === "ok";
      localStorage.removeItem(key);
    } catch {
      storage = false;
    }
    setStatus("[data-storage-status]", storage, "Available", "Unavailable");
    setStatus(
      "[data-download-status]",
      typeof Blob === "function" && typeof URL.createObjectURL === "function",
      "Available",
      "Unavailable",
    );
    const connection = () =>
      setStatus("[data-online-status]", navigator.onLine, "Online", "Offline");
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    connection();
  }
})();
