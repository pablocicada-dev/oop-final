(() => {
    "use strict";

    const TOKEN_KEY = "corp_admin_token";
    const PANEL_TITLES = {
        overview: "Dashboard Overview",
        products: "Products CRUD",
        brands: "Brands CRUD",
        news: "News Management & Publishing",
        events: "Events Management",
        inquiries: "Inquiry Triage & Status",
        users: "User Management (ADMIN Only)",
        notifications: "Live Broadcasts & Audit Log"
    };

    const state = {
        token: sessionStorage.getItem(TOKEN_KEY) || "",
        user: null,
        divisions: [],
        brands: [],
        products: [],
        news: [],
        events: [],
        inquiries: [],
        users: [],
        notifStatus: null
    };

    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => Array.from(document.querySelectorAll(sel));

    function escapeHtml(val) {
        if (val === null || val === undefined) {
            return "";
        }
        return String(val)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function isAdmin() {
        return state.user?.role === "ADMIN";
    }

    function showGlobalAlert(type, message) {
        const box = $("#admin-global-alert");
        box.className = `alert alert-${type} alert-dismissible fade show`;
        box.innerHTML = `
            <div>${escapeHtml(message)}</div>
            <button type="button" class="btn-close" aria-label="Close" id="admin-alert-close-btn"></button>
        `;
        box.classList.remove("d-none");
        $("#admin-alert-close-btn").addEventListener("click", () => box.classList.add("d-none"));
    }

    function hideGlobalAlert() {
        $("#admin-global-alert").classList.add("d-none");
    }

    async function apiFetch(url, options = {}) {
        const headers = {
            Accept: "application/json",
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
            ...(options.headers || {})
        };
        const response = await fetch(url, { ...options, headers });
        const raw = await response.text();
        let data = null;
        if (raw) {
            try {
                data = JSON.parse(raw);
            } catch {
                data = { message: raw };
            }
        }
        if (!response.ok) {
            let msg = data?.message || `HTTP ${response.status}`;
            if (data?.fieldErrors && Object.keys(data.fieldErrors).length > 0) {
                const detail = Object.entries(data.fieldErrors)
                    .map(([k, v]) => `${k}: ${v}`)
                    .join("; ");
                msg = `${msg} (${detail})`;
            }
            const err = new Error(msg);
            err.status = response.status;
            err.payload = data;
            throw err;
        }
        return data;
    }

    function switchView(authenticated) {
        $("#admin-login-view").classList.toggle("corp-hidden", authenticated);
        $("#admin-dashboard-view").classList.toggle("corp-hidden", !authenticated);
    }

    function switchPanel(panelKey) {
        const key = PANEL_TITLES[panelKey] ? panelKey : "overview";
        $$(".admin-panel").forEach((sec) => {
            sec.classList.toggle("corp-hidden", sec.id !== `panel-${key}`);
        });
        $$("#admin-sidebar-nav .nav-link").forEach((link) => {
            link.classList.toggle("active", link.dataset.panel === key);
        });
        $("#admin-panel-title").textContent = PANEL_TITLES[key];

        if (key === "users") {
            loadUsersPanel();
        }
    }

    function renderUserChrome() {
        if (!state.user) {
            return;
        }
        $("#admin-user-badge").textContent = state.user.displayBadge || state.user.fullName;
        $("#sidebar-user-summary").textContent = `${state.user.fullName} (${state.user.role})`;
        $("#admin-role-pill").textContent = state.user.role;
        $("#overview-access-summary").textContent = state.user.accessSummary || "";
    }

    function renderCountsAndOverview() {
        const publishedNews = state.news.filter((n) => n.published).length;
        const publishedEvents = state.events.filter((e) => e.published).length;
        const newInquiries = state.inquiries.filter((i) => i.status === "NEW").length;
        const connectedClients = state.notifStatus?.connectedClientCount ?? 0;

        $("#nav-count-products").textContent = String(state.products.length);
        $("#nav-count-brands").textContent = String(state.brands.length);
        $("#nav-count-news").textContent = String(state.news.length);
        $("#nav-count-events").textContent = String(state.events.length);
        $("#nav-count-inquiries").textContent = String(state.inquiries.length);
        $("#nav-count-clients").textContent = String(connectedClients);
        $("#nav-count-users").textContent = isAdmin() ? String(state.users.length) : "ADMIN";

        $("#stat-products").textContent = String(state.products.length);
        $("#stat-brands").textContent = String(state.brands.length);
        $("#stat-news").textContent = `${publishedNews} / ${state.news.length}`;
        $("#stat-events").textContent = `${publishedEvents} / ${state.events.length}`;
        $("#stat-inquiries").textContent = `${newInquiries} / ${state.inquiries.length}`;
        $("#stat-divisions").textContent = String(state.divisions.length);
        $("#stat-clients").textContent = String(connectedClients);
        $("#stat-broadcasts").textContent = String(state.notifStatus?.totalBroadcastsSent ?? 0);
    }

    function populateSelects() {
        $("#brand-divisionId").innerHTML = state.divisions.map((d) =>
            `<option value="${d.id}">${escapeHtml(d.name)} (${escapeHtml(d.code)})</option>`
        ).join("");

        $("#product-brandId").innerHTML = state.brands.map((b) =>
            `<option value="${b.id}">${escapeHtml(b.name)}</option>`
        ).join("");
    }

    function renderProductsTable() {
        const tbody = $("#admin-products-tbody");
        if (!state.products.length) {
            tbody.innerHTML = `<tr><td colspan="7" class="text-muted text-center py-4">No products found.</td></tr>`;
            return;
        }
        const delDisabled = isAdmin() ? "" : `disabled title="ADMIN role required to delete"`;
        tbody.innerHTML = state.products.map((p) => `
            <tr>
                <td class="font-monospace small">${escapeHtml(p.sku)}</td>
                <td>
                    <div class="fw-semibold">${escapeHtml(p.name)}</div>
                    <small class="text-muted">${escapeHtml(p.unit)}</small>
                </td>
                <td class="small">${escapeHtml(p.brandName || "--")}</td>
                <td class="tabular-nums small">${escapeHtml(p.price)}</td>
                <td class="tabular-nums small">${p.stockQuantity}</td>
                <td><span class="badge ${p.active ? "text-bg-success" : "text-bg-secondary"}">${p.active ? "Active" : "Inactive"}</span></td>
                <td class="text-end text-nowrap">
                    <button type="button" class="btn btn-outline-charcoal btn-sm py-1 px-2 edit-product-btn" data-id="${p.id}">Edit</button>
                    <button type="button" class="btn btn-outline-danger btn-sm rounded-pill delete-product-btn" data-id="${p.id}" ${delDisabled}>Delete</button>
                </td>
            </tr>
        `).join("");
    }

    function renderBrandsTable() {
        const tbody = $("#admin-brands-tbody");
        if (!state.brands.length) {
            tbody.innerHTML = `<tr><td colspan="5" class="text-muted text-center py-4">No brands found.</td></tr>`;
            return;
        }
        const delDisabled = isAdmin() ? "" : `disabled title="ADMIN role required to delete"`;
        tbody.innerHTML = state.brands.map((b) => `
            <tr>
                <td>
                    <div class="fw-semibold">${escapeHtml(b.name)}</div>
                    <small class="text-muted">${escapeHtml(b.tagline)}</small>
                </td>
                <td class="small">${escapeHtml(b.divisionName || "--")}</td>
                <td class="small">${escapeHtml(b.originCountry)}</td>
                <td class="tabular-nums small">${(b.products || []).length}</td>
                <td class="text-end text-nowrap">
                    <button type="button" class="btn btn-outline-charcoal btn-sm py-1 px-2 edit-brand-btn" data-id="${b.id}">Edit</button>
                    <button type="button" class="btn btn-outline-danger btn-sm rounded-pill delete-brand-btn" data-id="${b.id}" ${delDisabled}>Delete</button>
                </td>
            </tr>
        `).join("");
    }

    function renderNewsTable() {
        const tbody = $("#admin-news-tbody");
        if (!state.news.length) {
            tbody.innerHTML = `<tr><td colspan="5" class="text-muted text-center py-4">No news items found.</td></tr>`;
            return;
        }
        const delDisabled = isAdmin() ? "" : `disabled title="ADMIN role required to delete"`;
        tbody.innerHTML = state.news.map((n) => `
            <tr>
                <td>
                    <div class="fw-semibold">${escapeHtml(n.title)}</div>
                    <small class="text-muted">${escapeHtml(n.content.slice(0, 75))}${n.content.length > 75 ? "..." : ""}</small>
                </td>
                <td><span class="badge corp-badge-dark">${escapeHtml(n.category)}</span></td>
                <td class="small">${escapeHtml(n.authorName)}</td>
                <td><span class="badge ${n.published ? "text-bg-success" : "text-bg-warning"}">${n.published ? "Published" : "Draft"}</span></td>
                <td class="text-end text-nowrap">
                    ${!n.published ? `<button type="button" class="btn btn-orange-pill btn-sm py-1 px-2 publish-news-btn" data-id="${n.id}">Publish</button>` : ""}
                    <button type="button" class="btn btn-outline-charcoal btn-sm py-1 px-2 edit-news-btn" data-id="${n.id}">Edit</button>
                    <button type="button" class="btn btn-outline-danger btn-sm rounded-pill delete-news-btn" data-id="${n.id}" ${delDisabled}>Delete</button>
                </td>
            </tr>
        `).join("");
    }

    function renderEventsTable() {
        const tbody = $("#admin-events-tbody");
        if (!state.events.length) {
            tbody.innerHTML = `<tr><td colspan="5" class="text-muted text-center py-4">No events found.</td></tr>`;
            return;
        }
        const delDisabled = isAdmin() ? "" : `disabled title="ADMIN role required to delete"`;
        tbody.innerHTML = state.events.map((ev) => `
            <tr>
                <td>
                    <div class="fw-semibold">${escapeHtml(ev.title)}</div>
                    <small class="text-muted">${escapeHtml(ev.description.slice(0, 70))}${ev.description.length > 70 ? "..." : ""}</small>
                </td>
                <td class="tabular-nums small">${escapeHtml(ev.eventDate)}</td>
                <td class="small">${escapeHtml(ev.location)}</td>
                <td><span class="badge ${ev.published ? "text-bg-success" : "text-bg-warning"}">${ev.published ? "Published" : "Draft"}</span></td>
                <td class="text-end text-nowrap">
                    ${!ev.published ? `<button type="button" class="btn btn-orange-pill btn-sm py-1 px-2 publish-event-btn" data-id="${ev.id}">Publish</button>` : ""}
                    <button type="button" class="btn btn-outline-charcoal btn-sm py-1 px-2 edit-event-btn" data-id="${ev.id}">Edit</button>
                    <button type="button" class="btn btn-outline-danger btn-sm rounded-pill delete-event-btn" data-id="${ev.id}" ${delDisabled}>Delete</button>
                </td>
            </tr>
        `).join("");
    }

    function inquiryBadgeClass(status) {
        if (status === "RESOLVED") {
            return "text-bg-success";
        }
        if (status === "IN_REVIEW") {
            return "text-bg-info";
        }
        return "text-bg-warning";
    }

    function renderInquiriesTable() {
        const tbody = $("#admin-inquiries-tbody");
        if (!state.inquiries.length) {
            tbody.innerHTML = `<tr><td colspan="5" class="text-muted text-center py-4">No inquiries submitted yet.</td></tr>`;
            return;
        }
        tbody.innerHTML = state.inquiries.map((inq) => `
            <tr>
                <td class="tabular-nums small">#${inq.id}</td>
                <td class="small">
                    <div class="fw-semibold">${escapeHtml(inq.senderName)}</div>
                    <div class="text-muted">${escapeHtml(inq.senderEmail)}</div>
                    ${inq.organization ? `<div class="text-muted">${escapeHtml(inq.organization)}</div>` : ""}
                </td>
                <td class="small">
                    <div class="fw-semibold">${escapeHtml(inq.subject)}</div>
                    <div class="text-muted">${escapeHtml(inq.message)}</div>
                </td>
                <td><span class="badge ${inquiryBadgeClass(inq.status)}">${escapeHtml(inq.status)}</span></td>
                <td class="text-end">
                    <div class="d-inline-flex gap-1 align-items-center">
                        <select class="form-select form-select-sm inquiry-status-select" data-id="${inq.id}" style="width: 130px;">
                            <option value="NEW" ${inq.status === "NEW" ? "selected" : ""}>NEW</option>
                            <option value="IN_REVIEW" ${inq.status === "IN_REVIEW" ? "selected" : ""}>IN_REVIEW</option>
                            <option value="RESOLVED" ${inq.status === "RESOLVED" ? "selected" : ""}>RESOLVED</option>
                        </select>
                        <button type="button" class="btn btn-dark-pill btn-sm px-3 update-inquiry-btn" data-id="${inq.id}">Update</button>
                    </div>
                </td>
            </tr>
        `).join("");
    }

    function renderNotificationsPanel() {
        const st = state.notifStatus;
        if (!st) {
            return;
        }
        $("#notif-running").textContent = st.socketServerRunning ? "Running" : "Stopped";
        $("#notif-port").textContent = String(st.port ?? 9090);
        $("#notif-clients").textContent = String(st.connectedClientCount ?? 0);
        $("#notif-broadcasts").textContent = String(st.totalBroadcastsSent ?? 0);
        $("#notif-audits").textContent = String(st.asyncAuditCompletedCount ?? 0);

        const idsList = $("#notif-client-ids");
        const ids = st.connectedClientIds || [];
        idsList.innerHTML = ids.length
            ? ids.map((id) => `<li class="list-group-item px-0 font-monospace">${escapeHtml(id)}</li>`).join("")
            : `<li class="list-group-item px-0 text-muted">No subscribers currently connected.</li>`;

        const auditList = $("#notif-audit-log");
        const logs = st.recentAuditLog || [];
        auditList.innerHTML = logs.length
            ? logs.slice().reverse().map((entry) => `<li class="list-group-item px-0">${escapeHtml(entry)}</li>`).join("")
            : `<li class="list-group-item px-0 text-muted">No audit events recorded yet.</li>`;
    }

    function renderUsersTable() {
        const tbody = $("#admin-users-tbody");
        if (!state.users.length) {
            tbody.innerHTML = `<tr><td colspan="5" class="text-muted text-center py-4">No users found.</td></tr>`;
            return;
        }
        tbody.innerHTML = state.users.map((u) => {
            const selfRow = state.user && u.id === state.user.userId;
            return `
                <tr>
                    <td class="tabular-nums small">#${u.id}</td>
                    <td class="small">
                        <div class="fw-semibold">${escapeHtml(u.displayBadge)}</div>
                        <div class="text-muted">${escapeHtml(u.accessSummary)}</div>
                    </td>
                    <td class="small">${escapeHtml(u.email)}</td>
                    <td><span class="badge corp-badge-orange">${escapeHtml(u.role)}</span></td>
                    <td class="text-end">
                        <button type="button" class="btn btn-outline-danger btn-sm delete-user-btn"
                                data-id="${u.id}" ${selfRow ? `disabled title="Cannot delete signed-in account"` : ""}>
                            Delete
                        </button>
                    </td>
                </tr>
            `;
        }).join("");
    }

    async function loadUsersPanel() {
        const alertBox = $("#users-restricted-alert");
        const contentBox = $("#users-admin-content");
        try {
            state.users = await apiFetch("/api/admin/users");
            alertBox.classList.add("d-none");
            contentBox.classList.remove("corp-hidden");
            renderUsersTable();
            renderCountsAndOverview();
        } catch (err) {
            contentBox.classList.add("corp-hidden");
            alertBox.classList.remove("d-none");
            alertBox.innerHTML = `<strong>Access Restricted (HTTP ${err.status || 403}):</strong> ${escapeHtml(err.message)} User management is restricted to <code>ADMIN</code> accounts.`;
        }
    }

    async function loadAllDashboardData() {
        const [divisions, brands, products, news, events, inquiries, notifStatus] = await Promise.all([
            apiFetch("/api/admin/divisions"),
            apiFetch("/api/admin/brands"),
            apiFetch("/api/admin/products"),
            apiFetch("/api/admin/news"),
            apiFetch("/api/admin/events"),
            apiFetch("/api/admin/inquiries"),
            apiFetch("/api/admin/notifications/status")
        ]);

        state.divisions = divisions;
        state.brands = brands;
        state.products = products;
        state.news = news;
        state.events = events;
        state.inquiries = inquiries;
        state.notifStatus = notifStatus;

        if (isAdmin()) {
            state.users = await apiFetch("/api/admin/users");
            $("#users-restricted-alert").classList.add("d-none");
            $("#users-admin-content").classList.remove("corp-hidden");
            renderUsersTable();
        } else {
            state.users = [];
        }

        populateSelects();
        renderCountsAndOverview();
        renderProductsTable();
        renderBrandsTable();
        renderNewsTable();
        renderEventsTable();
        renderInquiriesTable();
        renderNotificationsPanel();
    }

    function resetProductForm() {
        $("#product-form").reset();
        $("#product-edit-id").value = "";
        $("#product-active").checked = true;
        $("#product-form-heading").textContent = "Add New Product";
        $("#product-save-btn").textContent = "Save Product";
    }

    function resetBrandForm() {
        $("#brand-form").reset();
        $("#brand-edit-id").value = "";
        $("#brand-form-heading").textContent = "Add New Brand";
        $("#brand-save-btn").textContent = "Save Brand";
    }

    function resetNewsForm() {
        $("#news-form").reset();
        $("#news-edit-id").value = "";
        $("#news-publish-now").checked = true;
        $("#news-form-heading").textContent = "Create News Article";
        $("#news-save-btn").textContent = "Save News";
    }

    function resetEventForm() {
        $("#event-form").reset();
        $("#event-edit-id").value = "";
        $("#event-publish-now").checked = true;
        $("#event-form-heading").textContent = "Create Corporate Event";
        $("#event-save-btn").textContent = "Save Event";
    }

    async function handleLogin(event) {
        event.preventDefault();
        const alertEl = $("#login-alert");
        alertEl.classList.add("d-none");

        const email = $("#login-email").value.trim();
        const password = $("#login-password").value;
        const btn = $("#login-submit-btn");
        const originalBtnHtml = btn.innerHTML;
        btn.disabled = true;
        btn.textContent = "Signing in...";

        try {
            const loginRes = await apiFetch("/api/auth/login", {
                method: "POST",
                body: JSON.stringify({ email, password })
            });
            if (loginRes.role !== "ADMIN" && loginRes.role !== "EDITOR") {
                throw new Error("Admin or Editor role is required to open the management console.");
            }
            state.token = loginRes.token;
            state.user = loginRes;
            sessionStorage.setItem(TOKEN_KEY, state.token);
            renderUserChrome();
            await loadAllDashboardData();
            switchPanel("overview");
            switchView(true);
        } catch (err) {
            alertEl.textContent = err.message;
            alertEl.classList.remove("d-none");
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalBtnHtml;
        }
    }

    async function handleLogout() {
        try {
            if (state.token) {
                await apiFetch("/api/auth/logout", { method: "POST" });
            }
        } catch {
            // Best-effort server session cleanup
        }
        state.token = "";
        state.user = null;
        sessionStorage.removeItem(TOKEN_KEY);
        hideGlobalAlert();
        switchView(false);
    }

    function bindEvents() {
        $("#admin-login-form").addEventListener("submit", handleLogin);

        $("#admin-logout-btn").addEventListener("click", handleLogout);
        $("#admin-refresh-all-btn").addEventListener("click", async () => {
            try {
                await loadAllDashboardData();
                showGlobalAlert("success", "Dashboard data refreshed from backend.");
            } catch (err) {
                showGlobalAlert("danger", err.message);
            }
        });

        document.addEventListener("click", async (event) => {
            const navTarget = event.target.closest("[data-panel]");
            if (navTarget) {
                event.preventDefault();
                switchPanel(navTarget.dataset.panel);
                return;
            }

            const editProd = event.target.closest(".edit-product-btn");
            if (editProd) {
                const p = state.products.find((item) => String(item.id) === editProd.dataset.id);
                if (p) {
                    $("#product-edit-id").value = p.id;
                    $("#product-sku").value = p.sku;
                    $("#product-name").value = p.name;
                    $("#product-brandId").value = p.brandId;
                    $("#product-price").value = p.price;
                    $("#product-stock").value = p.stockQuantity;
                    $("#product-unit").value = p.unit;
                    $("#product-description").value = p.description;
                    $("#product-active").checked = Boolean(p.active);
                    $("#product-form-heading").textContent = `Edit Product #${p.id}`;
                    $("#product-save-btn").textContent = "Update Product";
                }
                return;
            }

            const delProd = event.target.closest(".delete-product-btn");
            if (delProd) {
                try {
                    await apiFetch(`/api/admin/products/${delProd.dataset.id}`, { method: "DELETE" });
                    showGlobalAlert("success", "Product deleted.");
                    await loadAllDashboardData();
                } catch (err) {
                    showGlobalAlert("danger", err.message);
                }
                return;
            }

            const editBrand = event.target.closest(".edit-brand-btn");
            if (editBrand) {
                const b = state.brands.find((item) => String(item.id) === editBrand.dataset.id);
                if (b) {
                    $("#brand-edit-id").value = b.id;
                    $("#brand-name").value = b.name;
                    $("#brand-divisionId").value = b.divisionId;
                    $("#brand-tagline").value = b.tagline;
                    $("#brand-origin").value = b.originCountry;
                    $("#brand-form-heading").textContent = `Edit Brand #${b.id}`;
                    $("#brand-save-btn").textContent = "Update Brand";
                }
                return;
            }

            const delBrand = event.target.closest(".delete-brand-btn");
            if (delBrand) {
                try {
                    await apiFetch(`/api/admin/brands/${delBrand.dataset.id}`, { method: "DELETE" });
                    showGlobalAlert("success", "Brand deleted.");
                    await loadAllDashboardData();
                } catch (err) {
                    showGlobalAlert("danger", err.message);
                }
                return;
            }

            const pubNews = event.target.closest(".publish-news-btn");
            if (pubNews) {
                try {
                    const updated = await apiFetch(`/api/admin/news/${pubNews.dataset.id}/publish`, { method: "POST" });
                    await loadAllDashboardData();
                    showGlobalAlert("success", `Published "${updated.title}" and notified connected subscribers.`);
                } catch (err) {
                    showGlobalAlert("danger", err.message);
                }
                return;
            }

            const editNews = event.target.closest(".edit-news-btn");
            if (editNews) {
                const n = state.news.find((item) => String(item.id) === editNews.dataset.id);
                if (n) {
                    $("#news-edit-id").value = n.id;
                    $("#news-title").value = n.title;
                    $("#news-category").value = n.category;
                    $("#news-content").value = n.content;
                    $("#news-publish-now").checked = Boolean(n.published);
                    $("#news-form-heading").textContent = `Edit News #${n.id}`;
                    $("#news-save-btn").textContent = "Update News";
                }
                return;
            }

            const delNews = event.target.closest(".delete-news-btn");
            if (delNews) {
                try {
                    await apiFetch(`/api/admin/news/${delNews.dataset.id}`, { method: "DELETE" });
                    showGlobalAlert("success", "News article deleted.");
                    await loadAllDashboardData();
                } catch (err) {
                    showGlobalAlert("danger", err.message);
                }
                return;
            }

            const pubEvent = event.target.closest(".publish-event-btn");
            if (pubEvent) {
                try {
                    const updated = await apiFetch(`/api/admin/events/${pubEvent.dataset.id}/publish`, { method: "POST" });
                    await loadAllDashboardData();
                    showGlobalAlert("success", `Published event "${updated.title}".`);
                } catch (err) {
                    showGlobalAlert("danger", err.message);
                }
                return;
            }

            const editEvent = event.target.closest(".edit-event-btn");
            if (editEvent) {
                const ev = state.events.find((item) => String(item.id) === editEvent.dataset.id);
                if (ev) {
                    $("#event-edit-id").value = ev.id;
                    $("#event-title").value = ev.title;
                    $("#event-location").value = ev.location;
                    $("#event-date").value = ev.eventDate;
                    $("#event-description").value = ev.description;
                    $("#event-publish-now").checked = Boolean(ev.published);
                    $("#event-form-heading").textContent = `Edit Event #${ev.id}`;
                    $("#event-save-btn").textContent = "Update Event";
                }
                return;
            }

            const delEvent = event.target.closest(".delete-event-btn");
            if (delEvent) {
                try {
                    await apiFetch(`/api/admin/events/${delEvent.dataset.id}`, { method: "DELETE" });
                    showGlobalAlert("success", "Event deleted.");
                    await loadAllDashboardData();
                } catch (err) {
                    showGlobalAlert("danger", err.message);
                }
                return;
            }

            const updInq = event.target.closest(".update-inquiry-btn");
            if (updInq) {
                const id = updInq.dataset.id;
                const sel = document.querySelector(`.inquiry-status-select[data-id="${id}"]`);
                try {
                    const updated = await apiFetch(`/api/admin/inquiries/${id}/status`, {
                        method: "PATCH",
                        body: JSON.stringify({ status: sel.value })
                    });
                    await loadAllDashboardData();
                    showGlobalAlert("success", `Inquiry #${updated.id} updated to ${updated.status}.`);
                } catch (err) {
                    showGlobalAlert("danger", err.message);
                }
                return;
            }

            const delUser = event.target.closest(".delete-user-btn");
            if (delUser) {
                try {
                    await apiFetch(`/api/admin/users/${delUser.dataset.id}`, { method: "DELETE" });
                    await loadUsersPanel();
                    showGlobalAlert("success", "User account deleted.");
                } catch (err) {
                    showGlobalAlert("danger", err.message);
                }
            }
        });

        $("#product-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const id = $("#product-edit-id").value;
            const payload = {
                sku: $("#product-sku").value.trim(),
                name: $("#product-name").value.trim(),
                brandId: Number($("#product-brandId").value),
                price: Number($("#product-price").value),
                stockQuantity: Number($("#product-stock").value),
                unit: $("#product-unit").value.trim(),
                description: $("#product-description").value.trim(),
                active: $("#product-active").checked
            };
            try {
                if (id) {
                    await apiFetch(`/api/admin/products/${id}`, { method: "PUT", body: JSON.stringify(payload) });
                    showGlobalAlert("success", "Product updated.");
                } else {
                    await apiFetch("/api/admin/products", { method: "POST", body: JSON.stringify(payload) });
                    showGlobalAlert("success", "Product created.");
                }
                resetProductForm();
                await loadAllDashboardData();
            } catch (err) {
                showGlobalAlert("danger", err.message);
            }
        });
        $("#product-cancel-btn").addEventListener("click", resetProductForm);

        $("#brand-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const id = $("#brand-edit-id").value;
            const payload = {
                name: $("#brand-name").value.trim(),
                divisionId: Number($("#brand-divisionId").value),
                tagline: $("#brand-tagline").value.trim(),
                originCountry: $("#brand-origin").value.trim()
            };
            try {
                if (id) {
                    await apiFetch(`/api/admin/brands/${id}`, { method: "PUT", body: JSON.stringify(payload) });
                    showGlobalAlert("success", "Brand updated.");
                } else {
                    await apiFetch("/api/admin/brands", { method: "POST", body: JSON.stringify(payload) });
                    showGlobalAlert("success", "Brand created.");
                }
                resetBrandForm();
                await loadAllDashboardData();
            } catch (err) {
                showGlobalAlert("danger", err.message);
            }
        });
        $("#brand-cancel-btn").addEventListener("click", resetBrandForm);

        $("#news-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const id = $("#news-edit-id").value;
            const payload = {
                title: $("#news-title").value.trim(),
                category: $("#news-category").value.trim(),
                content: $("#news-content").value.trim(),
                publishImmediately: $("#news-publish-now").checked
            };
            try {
                if (id) {
                    const updated = await apiFetch(`/api/admin/news/${id}`, { method: "PUT", body: JSON.stringify(payload) });
                    showGlobalAlert("success", `Updated news "${updated.title}".`);
                } else {
                    const created = await apiFetch("/api/admin/news", { method: "POST", body: JSON.stringify(payload) });
                    const msg = created.published
                        ? `Created & published "${created.title}" and notified subscribers.`
                        : `Saved draft news "${created.title}".`;
                    showGlobalAlert("success", msg);
                }
                resetNewsForm();
                await loadAllDashboardData();
            } catch (err) {
                showGlobalAlert("danger", err.message);
            }
        });
        $("#news-cancel-btn").addEventListener("click", resetNewsForm);

        $("#event-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const id = $("#event-edit-id").value;
            const payload = {
                title: $("#event-title").value.trim(),
                location: $("#event-location").value.trim(),
                eventDate: $("#event-date").value,
                description: $("#event-description").value.trim(),
                publishImmediately: $("#event-publish-now").checked
            };
            try {
                if (id) {
                    await apiFetch(`/api/admin/events/${id}`, { method: "PUT", body: JSON.stringify(payload) });
                    showGlobalAlert("success", "Event updated.");
                } else {
                    await apiFetch("/api/admin/events", { method: "POST", body: JSON.stringify(payload) });
                    showGlobalAlert("success", "Event created.");
                }
                resetEventForm();
                await loadAllDashboardData();
            } catch (err) {
                showGlobalAlert("danger", err.message);
            }
        });
        $("#event-cancel-btn").addEventListener("click", resetEventForm);

        $("#user-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const payload = {
                fullName: $("#user-fullName").value.trim(),
                email: $("#user-email").value.trim(),
                password: $("#user-password").value,
                role: $("#user-role").value,
                detail: $("#user-detail").value.trim()
            };
            try {
                const created = await apiFetch("/api/admin/users", {
                    method: "POST",
                    body: JSON.stringify(payload)
                });
                $("#user-form").reset();
                await loadUsersPanel();
                showGlobalAlert("success", `Created user ${created.email} (${created.role}).`);
            } catch (err) {
                showGlobalAlert("danger", err.message);
            }
        });
    }

    document.addEventListener("DOMContentLoaded", async () => {
        bindEvents();
        if (!state.token) {
            switchView(false);
            return;
        }
        try {
            const me = await apiFetch("/api/auth/me");
            if (me.role !== "ADMIN" && me.role !== "EDITOR") {
                throw new Error("Insufficient role");
            }
            state.user = me;
            renderUserChrome();
            await loadAllDashboardData();
            switchPanel("overview");
            switchView(true);
        } catch {
            sessionStorage.removeItem(TOKEN_KEY);
            state.token = "";
            state.user = null;
            switchView(false);
        }
    });
})();
