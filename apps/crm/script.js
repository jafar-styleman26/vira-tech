
"use strict";

/* =====================================
   VIRA CRM 2.0
===================================== */

const STORAGE_KEY = "vira_crm_data";

let data = {
    customers: [],
    activities: []
};

let toastTimer;

const STATUS_LABELS = {
    new: "مشتری جدید",
    negotiating: "در حال مذاکره",
    active: "مشتری فعال",
    lost: "از دست‌رفته"
};

const ACTIVITY_LABELS = {
    call: "تماس تلفنی",
    meeting: "جلسه",
    message: "پیام",
    note: "یادداشت"
};

function $(id) {
    return document.getElementById(id);
}

/* ---------- Helpers ---------- */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function today() {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function toPersianNumber(value) {
    return Number(value || 0).toLocaleString("fa-IR");
}

function getStatusBadge(status) {
    const label = STATUS_LABELS[status] || STATUS_LABELS.new;

    return `<span class="badge badge-${escapeHTML(status)}">${label}</span>`;
}

function showToast(message) {
    const toast = $("toast");

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2800);
}

/* ---------- Storage ---------- */

function loadData() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        if (!saved) return;

        const parsed = JSON.parse(saved);

        if (parsed && Array.isArray(parsed.customers)) {
            data.customers = parsed.customers;
            data.activities = Array.isArray(parsed.activities)
                ? parsed.activities
                : [];
        }
    } catch (error) {
        console.error("Storage error:", error);
        showToast("خطا در بارگذاری اطلاعات");
    }
}

function saveData() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
        console.error(error);
        showToast("ذخیره اطلاعات انجام نشد!");
    }
}

/* ---------- Navigation ---------- */

function initNavigation() {
    document.querySelectorAll("nav a").forEach(link => {
        link.addEventListener("click", event => {
            event.preventDefault();

            const page = link.dataset.page;

            document.querySelectorAll("nav a").forEach(item => {
                item.classList.remove("active");
            });

            document.querySelectorAll(".page").forEach(item => {
                item.classList.remove("active");
            });

            link.classList.add("active");
            $(page).classList.add("active");

            $("pageTitle").textContent = link.textContent.trim();

            renderAll();
        });
    });
}

/* ---------- Customer Modal ---------- */

function openCustomerModal(customer = null) {
    $("customerForm").reset();
    $("customerId").value = "";

    $("modalTitle").textContent = customer
        ? "ویرایش مشتری"
        : "افزودن مشتری جدید";

    if (customer) {
        $("customerId").value = customer.id;
        $("customerName").value = customer.name;
        $("customerPhone").value = customer.phone;
        $("customerBusiness").value = customer.business || "";
        $("customerStatus").value = customer.status;
        $("customerFollowup").value = customer.followup || "";
        $("customerFollowupSubject").value =
            customer.followupSubject || "";
        $("customerNotes").value = customer.notes || "";
    }

    $("customerModal").classList.add("show");
}

function closeCustomerModal() {
    $("customerModal").classList.remove("show");
}

/* ---------- Customer CRUD ---------- */

function saveCustomer(event) {
    event.preventDefault();

    const id = $("customerId").value;
    const name = $("customerName").value.trim();
    const phone = $("customerPhone").value.trim();

    if (!name || !phone) {
        showToast("نام و شماره تماس الزامی است.");
        return;
    }

    const duplicate = data.customers.find(customer =>
        customer.phone === phone && customer.id !== id
    );

    if (duplicate) {
        showToast("این شماره تماس قبلاً ثبت شده است.");
        return;
    }

    const existing = data.customers.find(customer => customer.id === id);

    const customer = {
        id: id || Date.now().toString(),
        name,
        phone,
        business: $("customerBusiness").value.trim(),
        status: $("customerStatus").value,
        followup: $("customerFollowup").value,
        followupSubject: $("customerFollowupSubject").value.trim(),
        notes: $("customerNotes").value.trim(),
        createdAt: existing ? existing.createdAt : today(),
        updatedAt: today()
    };

    if (existing) {
        const index = data.customers.findIndex(item => item.id === id);
        data.customers[index] = customer;
        showToast("اطلاعات مشتری ویرایش شد.");
    } else {
        data.customers.unshift(customer);
        showToast("مشتری جدید ثبت شد.");
    }

    saveData();
    closeCustomerModal();
    renderAll();
}

function editCustomer(id) {
    const customer = data.customers.find(item => item.id === id);

    if (customer) openCustomerModal(customer);
}

function deleteCustomer(id) {
    const customer = data.customers.find(item => item.id === id);

    if (!customer) return;

    if (!confirm(`مشتری «${customer.name}» حذف شود؟`)) return;

    data.customers = data.customers.filter(item => item.id !== id);

    data.activities = data.activities.filter(
        item => item.customerId !== id
    );

    saveData();
    renderAll();
    showToast("مشتری و سوابق مرتبط حذف شدند.");
}

/* ---------- Customers ---------- */

function renderCustomers() {
    const search = $("customerSearch").value.trim().toLowerCase();
    const status = $("statusFilter").value;

    const filtered = data.customers.filter(customer => {
        const matchesSearch =
            customer.name.toLowerCase().includes(search) ||
            customer.phone.toLowerCase().includes(search) ||
            (customer.business || "").toLowerCase().includes(search);

        return matchesSearch &&
            (!status || customer.status === status);
    });

    if (!filtered.length) {
        $("customersTable").innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    مشتری‌ای پیدا نشد.
                </td>
            </tr>
        `;
        return;
    }

    $("customersTable").innerHTML = filtered.map(customer => `
        <tr>
            <td>${escapeHTML(customer.name)}</td>
            <td>${escapeHTML(customer.phone)}</td>
            <td>${escapeHTML(customer.business || "—")}</td>
            <td>${getStatusBadge(customer.status)}</td>
            <td>${escapeHTML(customer.followup || "—")}</td>
            <td>
                <button class="action-btn edit-btn"
                    data-action="edit"
                    data-id="${escapeHTML(customer.id)}">
                    ویرایش
                </button>

                <button class="action-btn delete-btn"
                    data-action="delete"
                    data-id="${escapeHTML(customer.id)}">
                    حذف
                </button>
            </td>
        </tr>
    `).join("");
}

/* ---------- Dashboard ---------- */

function renderDashboard() {
    const customers = data.customers;

    const followups = customers.filter(item => item.followup);

    $("totalCustomers").textContent = toPersianNumber(customers.length);

    $("activeCustomers").textContent = toPersianNumber(
        customers.filter(item => item.status === "active").length
    );

    $("negotiatingCustomers").textContent = toPersianNumber(
        customers.filter(item => item.status === "negotiating").length
    );

    $("todayFollowups").textContent = toPersianNumber(
        followups.filter(item => item.followup === today()).length
    );

    $("overdueFollowups").textContent = toPersianNumber(
        followups.filter(item => item.followup < today()).length
    );

    $("totalActivities").textContent = toPersianNumber(
        data.activities.length
    );

    const recent = customers.slice(0, 5);

    $("recentCustomers").innerHTML = recent.length
        ? recent.map(customer => `
            <tr>
                <td>${escapeHTML(customer.name)}</td>
                <td>${escapeHTML(customer.phone)}</td>
                <td>${getStatusBadge(customer.status)}</td>
                <td>${escapeHTML(customer.createdAt || "—")}</td>
            </tr>
        `).join("")
        : `<tr><td colspan="4" class="empty-state">هنوز مشتری‌ای ثبت نشده است.</td></tr>`;

    const upcoming = followups
        .filter(item => item.followup >= today())
        .sort((a, b) => a.followup.localeCompare(b.followup))
        .slice(0, 5);

    $("dashboardFollowups").innerHTML = upcoming.length
        ? upcoming.map(customer => `
            <tr>
                <td>${escapeHTML(customer.name)}</td>
                <td>${escapeHTML(customer.phone)}</td>
                <td>${escapeHTML(customer.followup)}</td>
                <td>${escapeHTML(customer.followupSubject || "پیگیری مشتری")}</td>
            </tr>
        `).join("")
        : `<tr><td colspan="4" class="empty-state">پیگیری آینده‌ای وجود ندارد.</td></tr>`;
}

/* ---------- Followups ---------- */

function renderFollowups() {
    const filter = $("followupFilter").value;

    const customers = data.customers
        .filter(item => item.followup)
        .filter(item => {
            if (filter === "overdue") return item.followup < today();
            if (filter === "today") return item.followup === today();
            if (filter === "upcoming") return item.followup > today();
            return true;
        })
        .sort((a, b) => a.followup.localeCompare(b.followup));

    if (!customers.length) {
        $("followupsTable").innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">پیگیری‌ای پیدا نشد.</td>
            </tr>
        `;
        return;
    }

    $("followupsTable").innerHTML = customers.map(customer => {
        const status =
            customer.followup < today() ? "عقب‌افتاده" :
            customer.followup === today() ? "امروز" : "آینده";

        return `
            <tr>
                <td>${escapeHTML(customer.name)}</td>
                <td>${escapeHTML(customer.phone)}</td>
                <td>${escapeHTML(customer.followupSubject || "پیگیری مشتری")}</td>
                <td>${escapeHTML(customer.followup)}</td>
                <td>${status}</td>
                <td>
                    <button class="action-btn edit-btn"
                        data-action="edit"
                        data-id="${escapeHTML(customer.id)}">
                        ویرایش
                    </button>
                </td>
            </tr>
        `;
    }).join("");
}

/* ---------- Activities ---------- */

function openActivityModal() {
    $("activityForm").reset();
    $("activityDate").value = today();

    const select = $("activityCustomer");

    select.innerHTML = `<option value="">انتخاب مشتری</option>` +
        data.customers.map(customer => `
            <option value="${escapeHTML(customer.id)}">
                ${escapeHTML(customer.name)} - ${escapeHTML(customer.phone)}
            </option>
        `).join("");

    if (!data.customers.length) {
        showToast("ابتدا یک مشتری ثبت کنید.");
        return;
    }

    $("activityModal").classList.add("show");
}

function closeActivityModal() {
    $("activityModal").classList.remove("show");
}

function saveActivity(event) {
    event.preventDefault();

    const customerId = $("activityCustomer").value;
    const customer = data.customers.find(
        item => item.id === customerId
    );

    if (!customer) {
        showToast("لطفاً مشتری را انتخاب کنید.");
        return;
    }

    const activity = {
        id: Date.now().toString(),
        customerId,
        type: $("activityType").value,
        title: $("activityTitle").value.trim(),
        date: $("activityDate").value,
        description: $("activityDescription").value.trim(),
        createdAt: new Date().toISOString()
    };

    if (!activity.title || !activity.date) {
        showToast("موضوع و تاریخ الزامی است.");
        return;
    }

    data.activities.unshift(activity);

    saveData();
    closeActivityModal();
    renderAll();

    showToast("فعالیت با موفقیت ثبت شد.");
}

function deleteActivity(id) {
    if (!confirm("این فعالیت حذف شود؟")) return;

    data.activities = data.activities.filter(
        item => item.id !== id
    );

    saveData();
    renderAll();

    showToast("فعالیت حذف شد.");
}

function renderActivities() {
    const activities = [...data.activities].sort(
        (a, b) => (b.date || "").localeCompare(a.date || "")
    );

    if (!activities.length) {
        $("activitiesTable").innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    هنوز فعالیتی ثبت نشده است.
                </td>
            </tr>
        `;
        return;
    }

    $("activitiesTable").innerHTML = activities.map(activity => {
        const customer = data.customers.find(
            item => item.id === activity.customerId
        );

        return `
            <tr>
                <td>${escapeHTML(customer?.name || "مشتری حذف‌شده")}</td>
                <td>${escapeHTML(ACTIVITY_LABELS[activity.type] || "فعالیت")}</td>
                <td>${escapeHTML(activity.title)}</td>
                <td>${escapeHTML(activity.date)}</td>
                <td>${escapeHTML(activity.description || "—")}</td>
                <td>
                    <button class="action-btn delete-btn"
                        data-action="delete-activity"
                        data-id="${escapeHTML(activity.id)}">
                        حذف
                    </button>
                </td>
            </tr>
        `;
    }).join("");
}

/* ---------- Reports ---------- */

function renderReports() {
    const customers = data.customers;
    const total = customers.length;

    const active = customers.filter(item => item.status === "active").length;
    const lost = customers.filter(item => item.status === "lost").length;

    $("reportTotal").textContent = toPersianNumber(total);
    $("reportActive").textContent = toPersianNumber(active);
    $("reportLost").textContent = toPersianNumber(lost);
    $("reportActivities").textContent = toPersianNumber(data.activities.length);

    const statuses = [
        { key: "new", label: "مشتریان جدید" },
        { key: "negotiating", label: "در حال مذاکره" },
        { key: "active", label: "مشتریان فعال" },
        { key: "lost", label: "مشتریان از دست‌رفته" }
    ];

    $("reportBreakdown").innerHTML = statuses.map(status => {
        const count = customers.filter(
            item => item.status === status.key
        ).length;

        const percent = total
            ? Math.round(count / total * 100)
            : 0;

        return `
            <div class="report-row">
                <div class="report-label">
                    <span>${status.label}</span>
                    <span>${toPersianNumber(count)} نفر (${toPersianNumber(percent)}٪)</span>
                </div>
                <div class="progress">
                    <span style="width:${percent}%"></span>
                </div>
            </div>
        `;
    }).join("");
}

/* ---------- Backup Export ---------- */

function exportBackup() {
    const blob = new Blob(
        [JSON.stringify(data, null, 2)],
        { type: "application/json;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "VIRA-CRM-Backup.json";
    link.click();

    URL.revokeObjectURL(url);

    showToast("نسخه پشتیبان دانلود شد.");
}

/* ---------- Backup Import ---------- */

function importBackup(event) {
    const file = event.target.files[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
        try {
            const imported = JSON.parse(reader.result);

            if (
                !imported ||
                !Array.isArray(imported.customers) ||
                (imported.activities !== undefined &&
                 !Array.isArray(imported.activities))
            ) {
                throw new Error("ساختار فایل معتبر نیست.");
            }

            const validCustomers = imported.customers.every(customer =>
                customer &&
                typeof customer.id === "string" &&
                typeof customer.name === "string" &&
                typeof customer.phone === "string"
            );

            const validActivities = (imported.activities || []).every(activity =>
                activity &&
                typeof activity.id === "string" &&
                typeof activity.customerId === "string"
            );

            if (!validCustomers || !validActivities) {
                throw new Error("اطلاعات فایل معتبر نیست.");
            }

            if (!confirm("اطلاعات فعلی با نسخه پشتیبان جایگزین شود؟")) {
                event.target.value = "";
                return;
            }

            data = {
                customers: imported.customers,
                activities: imported.activities || []
            };

            saveData();
            renderAll();

            showToast("بازیابی اطلاعات موفق بود.");
        } catch (error) {
            console.error(error);
            showToast("فایل پشتیبان معتبر نیست.");
        }

        event.target.value = "";
    };

    reader.onerror = () => {
        showToast("خواندن فایل با خطا مواجه شد.");
        event.target.value = "";
    };

    reader.readAsText(file);
}

/* ---------- Export Customers CSV ---------- */

function exportCustomers() {
    if (!data.customers.length) {
        showToast("مشتری‌ای برای خروجی وجود ندارد.");
        return;
    }

    const rows = [
        ["نام مشتری", "شماره تماس", "کسب‌وکار", "وضعیت", "پیگیری بعدی", "توضیحات"],
        ...data.customers.map(customer => [
            customer.name,
            customer.phone,
            customer.business || "",
            STATUS_LABELS[customer.status] || "",
            customer.followup || "",
            customer.notes || ""
        ])
    ];

    const csv = "\uFEFF" + rows.map(row =>
        row.map(value =>
            `"${String(value ?? "").replace(/"/g, '""')}"`
        ).join(",")
    ).join("\r\n");

    const blob = new Blob([csv], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "VIRA-CRM-Customers.csv";
    link.click();

    URL.revokeObjectURL(url);

    showToast("خروجی مشتریان آماده شد.");
}

/* ---------- Events ---------- */

function initEvents() {
    $("addCustomerBtn").addEventListener("click", () => {
        openCustomerModal();
    });

    $("closeModal").addEventListener("click", closeCustomerModal);
    $("cancelModal").addEventListener("click", closeCustomerModal);

    $("customerForm").addEventListener("submit", saveCustomer);

    $("customerSearch").addEventListener("input", renderCustomers);
    $("statusFilter").addEventListener("change", renderCustomers);
    $("followupFilter").addEventListener("change", renderFollowups);

    $("customersTable").addEventListener("click", event => {
        const button = event.target.closest("button[data-action]");

        if (!button) return;

        if (button.dataset.action === "edit") {
            editCustomer(button.dataset.id);
        }

        if (button.dataset.action === "delete") {
            deleteCustomer(button.dataset.id);
        }
    });

    $("followupsTable").addEventListener("click", event => {
        const button = event.target.closest("button[data-action='edit']");

        if (button) {
            editCustomer(button.dataset.id);
        }
    });

    $("addActivityBtn").addEventListener("click", openActivityModal);

    $("closeActivityModal").addEventListener("click", closeActivityModal);
    $("cancelActivityModal").addEventListener("click", closeActivityModal);

    $("activityForm").addEventListener("submit", saveActivity);

    $("activitiesTable").addEventListener("click", event => {
        const button = event.target.closest(
            "button[data-action='delete-activity']"
        );

        if (button) {
            deleteActivity(button.dataset.id);
        }
    });

    $("activityModal").addEventListener("click", event => {
        if (event.target === $("activityModal")) {
            closeActivityModal();
        }
    });

    $("customerModal").addEventListener("click", event => {
        if (event.target === $("customerModal")) {
            closeCustomerModal();
        }
    });

    $("exportBackup").addEventListener("click", exportBackup);
    $("backupFile").addEventListener("change", importBackup);
    $("exportCustomers").addEventListener("click", exportCustomers);
}

/* ---------- Render All ---------- */

function renderAll() {
    renderDashboard();
    renderCustomers();
    renderFollowups();
    renderActivities();
    renderReports();
}

/* ---------- Start ---------- */

document.addEventListener("DOMContentLoaded", () => {
    loadData();
    initNavigation();
    initEvents();
    renderAll();
});