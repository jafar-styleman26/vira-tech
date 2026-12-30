
"use strict";

/* =========================================
   VIRA DOCS
   Version 1.0
   ========================================= */

const STORAGE_KEY = "vira_docs_data";

let data = {
    customers: [],
    documents: []
};

let editingDocumentId = null;
let toastTimer = null;

const $ = (id) => document.getElementById(id);

const money = (value) =>
    new Intl.NumberFormat("fa-IR").format(Number(value) || 0);

const escapeHTML = (value) =>
    String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);

const documentTypes = {
    invoice: "فاکتور فروش",
    proforma: "پیش‌فاکتور",
    contract: "قرارداد"
};

/* STORAGE */

function loadData() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        if (saved) {
            const parsed = JSON.parse(saved);

            data.customers = Array.isArray(parsed.customers)
                ? parsed.customers : [];

            data.documents = Array.isArray(parsed.documents)
                ? parsed.documents : [];
        }
    } catch (error) {
        console.error("خطا در بارگذاری اطلاعات:", error);
        showToast("بارگذاری اطلاعات با مشکل مواجه شد");
    }
}

function saveData() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        return true;
    } catch (error) {
        console.error("خطا در ذخیره اطلاعات:", error);
        showToast("فضای ذخیره‌سازی کافی نیست");
        return false;
    }
}

/* GENERAL */

function showToast(message) {
    const toast = $("toast");
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2800);
}

function formatDate(value) {
    if (!value) return "-";

    const parts = value.split("-");
    if (parts.length !== 3) return value;

    return new Intl.DateTimeFormat("fa-IR").format(
        new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
    );
}

function generateId() {
    return Date.now().toString(36) +
        Math.random().toString(36).slice(2, 8);
}

function generateDocumentNumber() {
    const next = data.documents.length + 1;
    return "VD-" + String(next).padStart(5, "0");
}

function getCustomer(id) {
    return data.customers.find(customer => customer.id === id);
}

/* NAVIGATION */

function initNavigation() {
    document.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", event => {
            event.preventDefault();
            navigateTo(link.getAttribute("href").slice(1));
        });
    });

    window.addEventListener("hashchange", () => {
        const section = location.hash.replace("#", "") || "dashboard";
        activateSection(section);
    });

    const initial = location.hash.replace("#", "") || "dashboard";
    activateSection(initial);
}

function activateSection(sectionId) {
    const target = $(sectionId);
    const valid = target && target.classList.contains("page-section");

    document.querySelectorAll(".page-section").forEach(section => {
        section.classList.remove("active");
    });

    document.querySelectorAll(".nav-link").forEach(link => {
        link.classList.remove("active");
    });

    const section = valid ? sectionId : "dashboard";
    $(section).classList.add("active");

    const activeLink = document.querySelector(
        `.nav-link[href="#${section}"]`
    );

    if (activeLink) activeLink.classList.add("active");

    const titles = {
        dashboard: "داشبورد",
        documents: "مدیریت اسناد",
        customers: "مدیریت مشتریان",
        "new-document": "ایجاد سند جدید",
        settings: "تنظیمات"
    };

    $("pageTitle").textContent = titles[section] || "VIRA DOCS";

    if (section === "new-document" && !editingDocumentId) {
        prepareNewDocument();
    }
}

function navigateTo(section) {
    if (location.hash === "#" + section) {
        activateSection(section);
    } else {
        location.hash = section;
    }
}

/* DASHBOARD */

function renderDashboard() {
    $("totalDocuments").textContent = money(data.documents.length);

    $("totalInvoices").textContent = money(
        data.documents.filter(doc => doc.type === "invoice").length
    );

    $("totalCustomers").textContent = money(data.customers.length);

    const total = data.documents.reduce(
        (sum, doc) => sum + Number(doc.finalTotal || 0), 0
    );

    $("totalAmount").textContent = money(total);

    const recent = [...data.documents]
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 5);

    $("recentDocumentsTable").innerHTML = recent.length
        ? recent.map(doc => documentRow(doc)).join("")
        : emptyRow(6, "هنوز سندی ثبت نشده است.");
}

/* CUSTOMERS */

function openCustomerModal(customer = null) {
    const isEdit = Boolean(customer);

    $("modalTitle").textContent = isEdit
        ? "ویرایش مشتری"
        : "ثبت مشتری جدید";

    $("modalBody").innerHTML = `
        <form id="customerForm">
            <div class="form-group">
                <label>نام مشتری *</label>
                <input id="customerName" required
                    maxlength="100"
                    value="${escapeHTML(customer?.name || "")}">
            </div>

            <div class="form-group">
                <label>شماره تماس</label>
                <input id="customerPhone" maxlength="30"
                    value="${escapeHTML(customer?.phone || "")}">
            </div>

            <div class="form-group">
                <label>شناسه / کد ملی</label>
                <input id="customerCode" maxlength="30"
                    value="${escapeHTML(customer?.code || "")}">
            </div>

            <div class="form-group">
                <label>آدرس</label>
                <textarea id="customerAddress" rows="3"
                    maxlength="500">${escapeHTML(customer?.address || "")}</textarea>
            </div>

            <button class="primary-btn" type="submit">
                ${isEdit ? "ذخیره تغییرات" : "ثبت مشتری"}
            </button>
        </form>
    `;

    $("modal").classList.add("show");

    $("customerForm").addEventListener("submit", event => {
        event.preventDefault();

        const name = $("customerName").value.trim();

        if (!name) {
            showToast("نام مشتری را وارد کنید");
            return;
        }

        const customerData = {
            name,
            phone: $("customerPhone").value.trim(),
            code: $("customerCode").value.trim(),
            address: $("customerAddress").value.trim()
        };

        if (isEdit) {
            Object.assign(customer, customerData);
        } else {
            data.customers.push({
                id: generateId(),
                ...customerData,
                createdAt: Date.now()
            });
        }

        if (!saveData()) return;

        closeModal();
        renderAll();
        showToast(isEdit ? "اطلاعات مشتری ویرایش شد" : "مشتری ثبت شد");
    });
}

function renderCustomers() {
    const search = ($("customerSearch")?.value || "").trim().toLowerCase();

    const customers = data.customers.filter(customer => {
        const text = [
            customer.name,
            customer.phone,
            customer.code,
            customer.address
        ].join(" ").toLowerCase();

        return text.includes(search);
    });

    $("customersTable").innerHTML = customers.length
        ? customers.map(customer => `
            <tr>
                <td>${escapeHTML(customer.name)}</td>
                <td>${escapeHTML(customer.phone || "-")}</td>
                <td>${escapeHTML(customer.code || "-")}</td>
                <td>${escapeHTML(customer.address || "-")}</td>
                <td>
                    <button class="secondary-btn"
                        data-edit-customer="${customer.id}">
                        ویرایش
                    </button>
                    <button class="secondary-btn"
                        data-delete-customer="${customer.id}">
                        حذف
                    </button>
                </td>
            </tr>
        `).join("")
        : emptyRow(5, "مشتری‌ای پیدا نشد");

    const select = $("documentCustomer");
    const selected = select.value;

    select.innerHTML = `
        <option value="">انتخاب مشتری</option>
        ${data.customers.map(customer => `
            <option value="${customer.id}">
                ${escapeHTML(customer.name)}
            </option>
        `).join("")}
    `;

    if (data.customers.some(customer => customer.id === selected)) {
        select.value = selected;
    }
}

function deleteCustomer(id) {
    const hasDocuments = data.documents.some(doc => doc.customerId === id);

    if (hasDocuments) {
        showToast("این مشتری دارای سند است و قابل حذف نیست");
        return;
    }

    if (!confirm("مشتری حذف شود؟")) return;

    data.customers = data.customers.filter(customer => customer.id !== id);

    if (!saveData()) return;

    renderAll();
    showToast("مشتری حذف شد");
}

/* DOCUMENT FORM */

function prepareNewDocument() {
    editingDocumentId = null;

    $("documentForm").reset();

    $("documentType").disabled = false;
    $("documentNumber").value = generateDocumentNumber();
    $("documentDate").value = new Date().toISOString().slice(0, 10);

    $("itemsTable").innerHTML = "";

    addItemRow();
    calculateTotals();
}

function addItemRow(item = {}) {
    const row = document.createElement("tr");

    row.innerHTML = `
        <td>
            <input type="text" class="item-name"
                placeholder="شرح کالا یا خدمات"
                maxlength="200"
                value="${escapeHTML(item.name || "")}">
        </td>

        <td>
            <input type="number" class="item-quantity"
                min="0.01" step="any"
                value="${item.quantity ?? 1}">
        </td>

        <td>
            <input type="number" class="item-price"
                min="0" step="any"
                value="${item.price ?? 0}">
        </td>

        <td class="item-total">۰ تومان</td>

        <td>
            <button type="button" class="secondary-btn remove-item">
                حذف
            </button>
        </td>
    `;

    $("itemsTable").appendChild(row);
    calculateTotals();
}

function getItems() {
    return [...$("itemsTable").querySelectorAll("tr")]
        .map(row => {
            const name = row.querySelector(".item-name").value.trim();
            const quantity = Number(
                row.querySelector(".item-quantity").value
            );
            const price = Number(
                row.querySelector(".item-price").value
            );

            return {
                name,
                quantity,
                price,
                total: quantity * price
            };
        });
}

function calculateTotals() {
    const rows = [...$("itemsTable").querySelectorAll("tr")];

    let subtotal = 0;

    rows.forEach(row => {
        const quantity = Number(
            row.querySelector(".item-quantity").value
        );

        const price = Number(
            row.querySelector(".item-price").value
        );

        const total = quantity > 0 && price >= 0
            ? quantity * price
            : 0;

        row.querySelector(".item-total").textContent =
            money(total) + " تومان";

        subtotal += total;
    });

    const discountInput = $("discount");
    const taxInput = $("taxRate");

    const discount = Math.min(
        subtotal,
        Math.max(0, Number(discountInput.value) || 0)
    );

    const taxRate = Math.min(
        100,
        Math.max(0, Number(taxInput.value) || 0)
    );

    const taxable = subtotal - discount;
    const tax = taxable * taxRate / 100;
    const finalTotal = taxable + tax;

    $("subtotal").textContent = money(subtotal) + " تومان";
    $("discountAmount").textContent = money(discount) + " تومان";
    $("taxAmount").textContent = money(tax) + " تومان";
    $("finalTotal").textContent = money(finalTotal) + " تومان";

    return { subtotal, discount, taxRate, tax, finalTotal };
}

function saveDocument(event) {
    event.preventDefault();

    const customerId = $("documentCustomer").value;
    const customer = getCustomer(customerId);

    if (!customer) {
        showToast("ابتدا یک مشتری انتخاب کنید");
        return;
    }

    const items = getItems();

    if (!items.length || items.some(item =>
        !item.name || !Number.isFinite(item.quantity) ||
        item.quantity <= 0 || !Number.isFinite(item.price) ||
        item.price < 0
    )) {
        showToast("اطلاعات اقلام سند را بررسی کنید");
        return;
    }

    const totals = calculateTotals();

    const type = $("documentType").value;

    const documentData = {
        type,
        customerId,
        date: $("documentDate").value,
        items,
        subtotal: totals.subtotal,
        discount: totals.discount,
        taxRate: totals.taxRate,
        tax: totals.tax,
        finalTotal: totals.finalTotal,
        description: $("documentDescription").value.trim()
    };

    if (!documentData.date) {
        showToast("تاریخ سند را وارد کنید");
        return;
    }

    if (editingDocumentId) {
        const doc = data.documents.find(
            item => item.id === editingDocumentId
        );

        if (!doc) {
            showToast("سند موردنظر پیدا نشد");
            return;
        }

        Object.assign(doc, documentData);
    } else {
        data.documents.push({
            id: generateId(),
            number: generateDocumentNumber(),
            ...documentData,
            createdAt: Date.now()
        });
    }

    if (!saveData()) return;

    const message = editingDocumentId
        ? "سند ویرایش شد"
        : "سند با موفقیت ثبت شد";

    editingDocumentId = null;

    renderAll();
    navigateTo("documents");
    showToast(message);
}

function editDocument(id) {
    const doc = data.documents.find(item => item.id === id);
    if (!doc) return;

    editingDocumentId = id;

    $("documentType").disabled = false;
    $("documentType").value = doc.type;
    $("documentCustomer").value = doc.customerId;
    $("documentDate").value = doc.date;
    $("documentNumber").value = doc.number;
    $("discount").value = doc.discount || 0;
    $("taxRate").value = doc.taxRate || 0;
    $("documentDescription").value = doc.description || "";

    $("itemsTable").innerHTML = "";

    doc.items.forEach(item => addItemRow(item));

    calculateTotals();

    navigateTo("new-document");
}

/* DOCUMENTS TABLE */

function emptyRow(columns, message) {
    return `
        <tr>
            <td colspan="${columns}" class="empty-state">
                ${escapeHTML(message)}
            </td>
        </tr>
    `;
}

function documentRow(doc) {
    const customer = getCustomer(doc.customerId);

    return `
        <tr>
            <td>${escapeHTML(doc.number)}</td>
            <td>${escapeHTML(documentTypes[doc.type] || "سند")}</td>
            <td>${escapeHTML(customer?.name || "مشتری حذف‌شده")}</td>
            <td>${formatDate(doc.date)}</td>
            <td>${money(doc.finalTotal)} تومان</td>
            <td>
                <button class="secondary-btn" data-print="${doc.id}">
                    چاپ
                </button>
                <button class="secondary-btn" data-edit-document="${doc.id}">
                    ویرایش
                </button>
                <button class="secondary-btn" data-delete-document="${doc.id}">
                    حذف
                </button>
            </td>
        </tr>
    `;
}

function renderDocuments() {
    const search = ($("documentSearch").value || "").trim().toLowerCase();
    const filter = $("documentFilter").value;

    const documents = [...data.documents]
        .filter(doc => {
            const customer = getCustomer(doc.customerId);

            const matchesSearch = [
                doc.number,
                customer?.name || ""
            ].join(" ").toLowerCase().includes(search);

            const matchesType = filter === "all" || doc.type === filter;

            return matchesSearch && matchesType;
        })
        .sort((a, b) => b.createdAt - a.createdAt);

    $("documentsTable").innerHTML = documents.length
        ? documents.map(documentRow).join("")
        : emptyRow(6, "سندی برای نمایش وجود ندارد");
}

function deleteDocument(id) {
    if (!confirm("آیا از حذف این سند مطمئن هستید؟")) return;

    data.documents = data.documents.filter(doc => doc.id !== id);

    if (!saveData()) return;

    renderAll();
    showToast("سند حذف شد");
}

/* PRINT */

function printDocument(id) {
    const doc = data.documents.find(item => item.id === id);
    if (!doc) return;

    const customer = getCustomer(doc.customerId);

    const itemsHTML = doc.items.map(item => `
        <tr>
            <td>${escapeHTML(item.name)}</td>
            <td>${money(item.quantity)}</td>
            <td>${money(item.price)}</td>
            <td>${money(item.total)}</td>
        </tr>
    `).join("");

    const printWindow = window.open("", "_blank");

    if (!printWindow) {
        showToast("اجازه باز شدن پنجره چاپ را در مرورگر فعال کنید");
        return;
    }

    printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="fa" dir="rtl">
        <head>
            <meta charset="UTF-8">
            <title>${escapeHTML(doc.number)}</title>
            <style>
                body {
                    font-family: Tahoma, sans-serif;
                    padding: 35px;
                    color: #222;
                }
                h1 { color: #43218d; }
                .header {
                    display: flex;
                    justify-content: space-between;
                    border-bottom: 2px solid #43218d;
                    padding-bottom: 20px;
                }
                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 30px;
                }
                th, td {
                    border: 1px solid #ddd;
                    padding: 12px;
                    text-align: right;
                }
                th { background: #eee; }
                .totals {
                    width: 320px;
                    margin: 25px 0 0 auto;
                    line-height: 2.5;
                }
                .final {
                    font-size: 19px;
                    font-weight: bold;
                    border-top: 2px solid #43218d;
                }
                .description { margin-top: 30px; }
                footer {
                    margin-top: 70px;
                    text-align: center;
                    color: #777;
                }
                @media print {
                    body { padding: 10px; }
                }
            </style>
        </head>
        <body>
            <div class="header">
                <div>
                    <h1>VIRA TECH</h1>
                    <p>${escapeHTML(documentTypes[doc.type])}</p>
                </div>
                <div>
                    <p>شماره: ${escapeHTML(doc.number)}</p>
                    <p>تاریخ: ${formatDate(doc.date)}</p>
                </div>
            </div>

            <h3>مشخصات مشتری</h3>
            <p>نام: ${escapeHTML(customer?.name || "-")}</p>
            <p>تلفن: ${escapeHTML(customer?.phone || "-")}</p>
            <p>آدرس: ${escapeHTML(customer?.address || "-")}</p>

            <table>
                <thead>
                    <tr>
                        <th>شرح</th>
                        <th>تعداد</th>
                        <th>قیمت واحد (تومان)</th>
                        <th>مبلغ کل (تومان)</th>
                    </tr>
                </thead>
                <tbody>${itemsHTML}</tbody>
            </table>

            <div class="totals">
                <div>جمع کل: ${money(doc.subtotal)} تومان</div>
                <div>تخفیف: ${money(doc.discount)} تومان</div>
                <div>مالیات: ${money(doc.tax)} تومان</div>
                <div class="final">
                    مبلغ نهایی: ${money(doc.finalTotal)} تومان
                </div>
            </div>

            <div class="description">
                <strong>توضیحات:</strong>
                <p>${escapeHTML(doc.description || "-")}</p>
            </div>

            <footer>VIRA TECH | تمام حقوق محفوظ است.</footer>

            <script>
                window.onload = function() {
                    window.print();
                };
            <\/script>
        </body>
        </html>
    `);

    printWindow.document.close();
}

/* MODAL */

function closeModal() {
    $("modal").classList.remove("show");
}

/* BACKUP */

function exportBackup() {
    const backup = {
        app: "VIRA DOCS",
        version: "1.0",
        exportedAt: new Date().toISOString(),
        data
    };

    const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: "application/json;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "VIRA-DOCS-Backup.json";
    link.click();

    URL.revokeObjectURL(url);
    showToast("نسخه پشتیبان آماده شد");
}

function importBackup() {
    const file = $("backupFile").files[0];

    if (!file) {
        showToast("ابتدا فایل پشتیبان را انتخاب کنید");
        return;
    }

    const reader = new FileReader();

    reader.onload = () => {
        try {
            const parsed = JSON.parse(reader.result);
            const imported = parsed.data || parsed;

            if (!Array.isArray(imported.customers) ||
                !Array.isArray(imported.documents)) {
                throw new Error("Invalid backup");
            }

            if (!confirm("اطلاعات فعلی با نسخه پشتیبان جایگزین شود؟")) {
                return;
            }

            const previousData = data;

            data = {
                customers: imported.customers,
                documents: imported.documents
            };

            if (!saveData()) {
                data = previousData;
                return;
            }

            $("backupFile").value = "";
            renderAll();
            showToast("اطلاعات با موفقیت بازیابی شد");

        } catch (error) {
            console.error(error);
            showToast("فایل پشتیبان معتبر نیست");
        }
    };

    reader.onerror = () => showToast("خواندن فایل با مشکل مواجه شد");

    reader.readAsText(file);
}

/* RENDER */

function renderAll() {
    renderDashboard();
    renderCustomers();
    renderDocuments();
}

/* EVENTS */

function initEvents() {
    $("quickCreate").addEventListener("click", () => {
        editingDocumentId = null;
        navigateTo("new-document");
    });

    $("createDocument").addEventListener("click", () => {
        editingDocumentId = null;
        navigateTo("new-document");
    });

    $("addCustomer").addEventListener("click", () => {
        openCustomerModal();
    });

    $("addItem").addEventListener("click", () => addItemRow());

    $("documentForm").addEventListener("submit", saveDocument);

    $("documentSearch").addEventListener("input", renderDocuments);
    $("documentFilter").addEventListener("change", renderDocuments);
    $("customerSearch").addEventListener("input", renderCustomers);

    $("discount").addEventListener("input", calculateTotals);
    $("taxRate").addEventListener("input", calculateTotals);

    $("itemsTable").addEventListener("input", event => {
        if (event.target.matches("input")) {
            calculateTotals();
        }
    });

    $("itemsTable").addEventListener("click", event => {
        const button = event.target.closest(".remove-item");
        if (!button) return;

        if ($("itemsTable").querySelectorAll("tr").length <= 1) {
            showToast("حداقل یک ردیف باید وجود داشته باشد");
            return;
        }

        button.closest("tr").remove();
        calculateTotals();
    });

    $("customersTable").addEventListener("click", event => {
        const edit = event.target.closest("[data-edit-customer]");
        const remove = event.target.closest("[data-delete-customer]");

        if (edit) {
            const customer = getCustomer(edit.dataset.editCustomer);
            if (customer) openCustomerModal(customer);
        }

        if (remove) {
            deleteCustomer(remove.dataset.deleteCustomer);
        }
    });

    document.addEventListener("click", event => {
        const edit = event.target.closest("[data-edit-document]");
        const remove = event.target.closest("[data-delete-document]");
        const print = event.target.closest("[data-print]");

        if (edit) editDocument(edit.dataset.editDocument);
        if (remove) deleteDocument(remove.dataset.deleteDocument);
        if (print) printDocument(print.dataset.print);
    });

    $("closeModal").addEventListener("click", closeModal);

    $("modal").addEventListener("click", event => {
        if (event.target === $("modal")) closeModal();
    });

    $("exportBackup").addEventListener("click", exportBackup);
    $("importBackup").addEventListener("click", importBackup);
}

/* START */

document.addEventListener("DOMContentLoaded", () => {
    loadData();
    initNavigation();
    initEvents();
    renderAll();
    prepareNewDocument();
});