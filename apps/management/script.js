"use strict";

/* =========================================
   VIRA MANAGEMENT
   نسخه 3.1
   ========================================= */

const STORAGE_KEY = "vira_management_data";
const LOW_STOCK_LIMIT = 5;

const PAYMENT_METHODS = {
    cash: "نقدی",
    card: "کارت‌به‌کارت",
    pos: "دستگاه کارت‌خوان",
    bank: "واریز بانکی"
};

const STATUS_LABELS = {
    pending: "در انتظار",
    processing: "در حال انجام",
    completed: "تکمیل شده",
    cancelled: "لغو شده"
};

let data = {
    customers: [],
    products: [],
    orders: [],
    transactions: []
};

let currentEdit = null;
let currentChart = null;

const $ = (selector, parent = document) =>
    parent.querySelector(selector);

const $$ = (selector, parent = document) =>
    [...parent.querySelectorAll(selector)];

/* =========================================
   ابزارهای عمومی
   ========================================= */

function uid() {
    return Date.now().toString(36) +
        Math.random().toString(36).slice(2, 8);
}

function today() {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function formatNumber(value) {
    return Number(value || 0).toLocaleString("fa-IR");
}

function formatMoney(value) {
    return `${formatNumber(value)} تومان`;
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function getCollection(type) {
    if (type === "finance") return data.transactions;
    return data[`${type}s`] || [];
}

function showToast(message, type = "success") {
    let toast = $("#toast");

    if (!toast) {
        toast = document.createElement("div");
        toast.id = "toast";
        toast.className = "toast";
        document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.className = `toast show ${type}`;

    clearTimeout(toast._timer);

    toast._timer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}

function confirmAction(message) {
    return window.confirm(message);
}

function getPaymentMethodLabel(method) {
    return PAYMENT_METHODS[method] || method || "نامشخص";
}

function getStatusLabel(status) {
    return STATUS_LABELS[status] || status || "نامشخص";
}

function getOrderTotal(order) {
    return Number(order.total || 0);
}

function getOrderPaid(order) {
    if (Array.isArray(order.payments)) {
        return order.payments.reduce(
            (sum, payment) => sum + Number(payment.amount || 0), 0
        );
    }

    return Number(order.paid || 0);
}

function getOrderDebt(order) {
    return Math.max(0, getOrderTotal(order) - getOrderPaid(order));
}

function getTotalDebt() {
    return data.orders
        .filter(order => order.status !== "cancelled")
        .reduce((sum, order) => sum + getOrderDebt(order), 0);
}

function getTotalReceived() {
    return data.orders.reduce(
        (sum, order) => sum + getOrderPaid(order), 0
    );
}

/* =========================================
   ذخیره و بارگذاری اطلاعات
   ========================================= */

function saveData() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
        console.error("خطا در ذخیره اطلاعات:", error);
        showToast("ذخیره اطلاعات انجام نشد.", "error");
    }
}

function migrateData() {
    data.customers = Array.isArray(data.customers) ? data.customers : [];
    data.products = Array.isArray(data.products) ? data.products : [];
    data.orders = Array.isArray(data.orders) ? data.orders : [];
    data.transactions = Array.isArray(data.transactions)
        ? data.transactions
        : [];

    data.orders.forEach(order => {
        if (!order.id) order.id = uid();

        if (!order.invoiceNumber) {
            order.invoiceNumber = `INV-${String(order.id).slice(-6)}`;
        }

        if (!Array.isArray(order.payments)) {
            const oldPaid = Number(order.paid || 0);

            order.payments = oldPaid > 0
                ? [{
                    id: uid(),
                    amount: oldPaid,
                    method: "cash",
                    date: order.date || today()
                }]
                : [];
        }

        order.total = Number(order.total || 0);
        order.quantity = Number(order.quantity || 0);
        order.paid = getOrderPaid(order);
        order.debt = getOrderDebt(order);
        order.status = order.status || "pending";
        order.date = order.date || today();
    });

    data.products.forEach(product => {
        if (!product.id) product.id = uid();
        product.price = Number(product.price || 0);
        product.stock = Number(product.stock || 0);
    });

    data.customers.forEach(customer => {
        if (!customer.id) customer.id = uid();
    });

    data.transactions.forEach(transaction => {
        if (!transaction.id) transaction.id = uid();
        transaction.amount = Number(transaction.amount || 0);
        transaction.date = transaction.date || today();
    });
}

function loadData() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        if (saved) {
            const parsed = JSON.parse(saved);

            data = {
                ...data,
                ...parsed
            };
        }
    } catch (error) {
        console.error("خطا در خواندن اطلاعات:", error);
        showToast("خواندن اطلاعات ذخیره‌شده با مشکل مواجه شد.", "error");
    }

    migrateData();
    saveData();
}

/* =========================================
   مدیریت منو و صفحات
   ========================================= */

function navigateToPage(page) {
    const target = $(`#${page}`);

    if (!target || !target.classList.contains("page-section")) {
        return;
    }

    $$(".page-section").forEach(section => {
        section.classList.remove("active");
    });

    target.classList.add("active");

    $$(".menu-link").forEach(link => {
        link.classList.toggle(
            "active",
            link.getAttribute("href") === `#${page}`
        );
    });

    if (page === "dashboard") {
        setTimeout(renderChart, 100);
    }

    if (page === "reports") {
        renderReports();
    }
}

function initNavigation() {
    window.addEventListener("hashchange", () => {
        navigateToPage(location.hash.slice(1) || "dashboard");
    });

    $$(".menu-link").forEach(link => {
        link.addEventListener("click", event => {
            const href = link.getAttribute("href");

            if (!href || !href.startsWith("#")) return;

            const page = href.slice(1);

            if (!$(`#${page}`)) return;

            event.preventDefault();

            if (location.hash === href) {
                navigateToPage(page);
            } else {
                location.hash = href;
            }
        });
    });

    $$("[data-view]").forEach(button => {
        button.addEventListener("click", () => {
            const page = button.dataset.view;
            if (page) location.hash = page;
        });
    });

    navigateToPage(location.hash.slice(1) || "dashboard");
}

/* =========================================
   مدیریت مودال
   ========================================= */

function openModal(title, content) {
    const modal = $("#modal");
    const modalTitle = $("#modalTitle");
    const modalBody = $("#modalBody");

    if (!modal || !modalBody) return;

    if (modalTitle) modalTitle.textContent = title;

    modalBody.innerHTML = content;
    modal.classList.add("show");
}

function closeModal() {
    const modal = $("#modal");

    if (modal) modal.classList.remove("show");

    currentEdit = null;
}

/* =========================================
   فیلدهای فرم
   ========================================= */

function field(label, name, value = "", type = "text", required = true) {
    return `
        <div class="form-group">
            <label for="${escapeHTML(name)}">${escapeHTML(label)}</label>
            <input
                id="${escapeHTML(name)}"
                name="${escapeHTML(name)}"
                type="${escapeHTML(type)}"
                value="${escapeHTML(value)}"
                ${required ? "required" : ""}
                ${type === "number" ? 'min="0" step="1"' : ""}
            >
        </div>
    `;
}

function selectField(label, name, options, selected = "") {
    return `
        <div class="form-group">
            <label for="${escapeHTML(name)}">${escapeHTML(label)}</label>
            <select id="${escapeHTML(name)}" name="${escapeHTML(name)}" required>
                ${options.map(option => `
                    <option
                        value="${escapeHTML(option.value)}"
                        ${option.value === selected ? "selected" : ""}
                    >
                        ${escapeHTML(option.label)}
                    </option>
                `).join("")}
            </select>
        </div>
    `;
}

function getFormValues(form) {
    return Object.fromEntries(new FormData(form).entries());
}

/* =========================================
   مشتریان
   ========================================= */

function openCustomerModal(customer = null) {
    currentEdit = customer
        ? { type: "customer", id: customer.id }
        : null;

    openModal(
        customer ? "ویرایش مشتری" : "افزودن مشتری",
        `
        <form id="dataForm" data-type="customer">
            ${field("نام مشتری", "name", customer?.name || "")}
            ${field("شماره تماس", "phone", customer?.phone || "", "tel")}
            ${field("آدرس", "address", customer?.address || "", "text", false)}

            <button type="submit" class="btn btn-primary">
                ذخیره مشتری
            </button>
        </form>
        `
    );
}

function saveCustomer(values) {
    if (!values.name.trim()) {
        showToast("نام مشتری را وارد کنید.", "error");
        return false;
    }

    const customer = {
        id: currentEdit?.id || uid(),
        name: values.name.trim(),
        phone: values.phone.trim(),
        address: values.address.trim()
    };

    if (currentEdit?.type === "customer") {
        const index = data.customers.findIndex(
            item => item.id === currentEdit.id
        );

        if (index !== -1) data.customers[index] = customer;
    } else {
        data.customers.push(customer);
    }

    return true;
}

function renderCustomers() {
    const table = $("#customersTable");
    if (!table) return;

    table.innerHTML = data.customers.map(customer => `
        <tr>
            <td>${escapeHTML(customer.name)}</td>
            <td>${escapeHTML(customer.phone)}</td>
            <td>${escapeHTML(customer.address || "-")}</td>
            <td>
                <button class="btn btn-sm btn-edit"
                    data-edit="customer" data-id="${escapeHTML(customer.id)}">
                    ویرایش
                </button>
                <button class="btn btn-sm btn-danger"
                    data-delete="customer" data-id="${escapeHTML(customer.id)}">
                    حذف
                </button>
            </td>
        </tr>
    `).join("");

    const select = $("#orderCustomer");

    if (select) {
        select.innerHTML = `
            <option value="">انتخاب مشتری</option>
            ${data.customers.map(customer => `
                <option value="${escapeHTML(customer.id)}">
                    ${escapeHTML(customer.name)}
                </option>
            `).join("")}
        `;
    }
}

/* =========================================
   محصولات
   ========================================= */

function openProductModal(product = null) {
    currentEdit = product
        ? { type: "product", id: product.id }
        : null;

    openModal(
        product ? "ویرایش محصول" : "افزودن محصول",
        `
        <form id="dataForm" data-type="product">
            ${field("نام محصول", "name", product?.name || "")}
            ${field("قیمت محصول", "price", product?.price || "", "number")}
            ${field("موجودی", "stock", product?.stock ?? "", "number")}

            <button type="submit" class="btn btn-primary">
                ذخیره محصول
            </button>
        </form>
        `
    );
}

function saveProduct(values) {
    const price = Number(values.price);
    const stock = Number(values.stock);

    if (!values.name.trim() || !Number.isFinite(price) ||
        !Number.isFinite(stock) || price < 0 || stock < 0) {
        showToast("اطلاعات محصول را به‌درستی وارد کنید.", "error");
        return false;
    }

    const product = {
        id: currentEdit?.id || uid(),
        name: values.name.trim(),
        price,
        stock
    };

    if (currentEdit?.type === "product") {
        const index = data.products.findIndex(
            item => item.id === currentEdit.id
        );

        if (index !== -1) data.products[index] = product;
    } else {
        data.products.push(product);
    }

    return true;
}

function renderProducts() {
    const table = $("#productsTable");
    if (!table) return;

    table.innerHTML = data.products.map(product => {
        const stockStatus = product.stock <= 0
            ? "اتمام موجودی"
            : product.stock <= LOW_STOCK_LIMIT
                ? "موجودی کم"
                : "موجود";

        return `
            <tr>
                <td>${escapeHTML(product.name)}</td>
                <td>${formatMoney(product.price)}</td>
                <td>${formatNumber(product.stock)}</td>
                <td>
                    <span class="status ${
                        product.stock <= 0 ? "cancelled" :
                        product.stock <= LOW_STOCK_LIMIT ? "pending" : "completed"
                    }">
                        ${stockStatus}
                    </span>
                </td>
                <td>
                    <button class="btn btn-sm btn-edit"
                        data-edit="product" data-id="${escapeHTML(product.id)}">
                        ویرایش
                    </button>
                    <button class="btn btn-sm btn-danger"
                        data-delete="product" data-id="${escapeHTML(product.id)}">
                        حذف
                    </button>
                </td>
            </tr>
        `;
    }).join("");

    const select = $("#orderProduct");

    if (select) {
        select.innerHTML = `
            <option value="">انتخاب محصول</option>
            ${data.products.map(product => `
                <option value="${escapeHTML(product.id)}">
                    ${escapeHTML(product.name)} - موجودی: ${formatNumber(product.stock)}
                </option>
            `).join("")}
        `;
    }
}

/* =========================================
   سفارش‌ها
   ========================================= */

function openOrderModal(order = null) {
    currentEdit = order
        ? { type: "order", id: order.id }
        : null;

    const customerOptions = [
        { value: "", label: "انتخاب مشتری" },
        ...data.customers.map(customer => ({
            value: customer.id,
            label: customer.name
        }))
    ];

    const productOptions = [
        { value: "", label: "انتخاب محصول" },
        ...data.products.map(product => ({
            value: product.id,
            label: `${product.name} (موجودی: ${product.stock})`
        }))
    ];

    openModal(
        order ? "ویرایش سفارش" : "ثبت سفارش جدید",
        `
        <form id="dataForm" data-type="order">
            ${selectField("مشتری", "customerId", customerOptions, order?.customerId || "")}
            ${selectField("محصول", "productId", productOptions, order?.productId || "")}
            ${field("تعداد", "quantity", order?.quantity || "1", "number")}
            ${selectField("وضعیت سفارش", "status", [
                { value: "pending", label: "در انتظار" },
                { value: "processing", label: "در حال انجام" },
                { value: "completed", label: "تکمیل شده" },
                { value: "cancelled", label: "لغو شده" }
            ], order?.status || "pending")}

            ${order ? "" : `
                ${field("مبلغ پرداخت اولیه", "initialPayment", "0", "number", false)}
                ${selectField("روش پرداخت", "paymentMethod", [
                    { value: "cash", label: "نقدی" },
                    { value: "card", label: "کارت‌به‌کارت" },
                    { value: "pos", label: "دستگاه کارت‌خوان" },
                    { value: "bank", label: "واریز بانکی" }
                ], "cash")}
            `}

            <button type="submit" class="btn btn-primary">
                ذخیره سفارش
            </button>
        </form>
        `
    );
}

function saveOrder(values) {
    const customer = data.customers.find(
        item => item.id === values.customerId
    );

    const product = data.products.find(
        item => item.id === values.productId
    );

    const quantity = Number(values.quantity);

    if (!customer || !product || !Number.isInteger(quantity) || quantity <= 0) {
        showToast("مشتری، محصول و تعداد معتبر را انتخاب کنید.", "error");
        return false;
    }

    const oldOrder = currentEdit
        ? data.orders.find(item => item.id === currentEdit.id)
        : null;

    if (oldOrder && getOrderPaid(oldOrder) > 0) {
        showToast("سفارش دارای پرداخت ثبت‌شده قابل ویرایش نیست.", "error");
        return false;
    }

    const oldProduct = oldOrder
        ? data.products.find(item => item.id === oldOrder.productId)
        : null;

    if (oldOrder && oldProduct && oldOrder.status !== "cancelled") {
        oldProduct.stock += Number(oldOrder.quantity || 0);
    }

    if (values.status !== "cancelled" && product.stock < quantity) {
        if (oldOrder && oldProduct && oldOrder.status !== "cancelled") {
            oldProduct.stock -= Number(oldOrder.quantity || 0);
        }

        showToast("موجودی محصول کافی نیست.", "error");
        return false;
    }

    if (values.status !== "cancelled") {
        product.stock -= quantity;
    }

    const total = product.price * quantity;

    const order = {
        id: oldOrder?.id || uid(),
        invoiceNumber: oldOrder?.invoiceNumber ||
            `INV-${Date.now().toString().slice(-8)}`,
        customerId: customer.id,
        customerName: customer.name,
        productId: product.id,
        productName: product.name,
        quantity,
        price: product.price,
        total,
        status: values.status,
        date: oldOrder?.date || today(),
        payments: oldOrder?.payments || []
    };

    if (!oldOrder) {
        const initialPayment = Number(values.initialPayment || 0);

        if (!Number.isFinite(initialPayment) ||
            initialPayment < 0 || initialPayment > total) {
            product.stock += values.status === "cancelled" ? 0 : quantity;
            showToast("مبلغ پرداخت اولیه معتبر نیست.", "error");
            return false;
        }

        if (initialPayment > 0) {
            order.payments.push({
                id: uid(),
                amount: initialPayment,
                method: values.paymentMethod || "cash",
                date: today()
            });
        }

        data.orders.push(order);
    } else {
        const index = data.orders.findIndex(item => item.id === oldOrder.id);
        if (index !== -1) data.orders[index] = order;
    }

    order.paid = getOrderPaid(order);
    order.debt = getOrderDebt(order);

    return true;
}

function renderOrders() {
    const table = $("#ordersTable");
    if (!table) return;

    table.innerHTML = data.orders.map(order => {
        const customer = data.customers.find(
            item => item.id === order.customerId
        );

        const customerName = customer?.name || order.customerName || "-";

        return `
            <tr>
                <td>${escapeHTML(order.invoiceNumber || "-")}</td>
                <td>${escapeHTML(customerName)}</td>
                <td>${escapeHTML(order.productName || "-")}</td>
                <td>${formatNumber(order.quantity)}</td>
                <td>${formatMoney(order.total)}</td>
                <td>${formatMoney(getOrderPaid(order))}</td>
                <td>${formatMoney(getOrderDebt(order))}</td>
                <td>${escapeHTML(order.date || "-")}</td>
                <td>
                    <span class="status ${escapeHTML(order.status)}">
                        ${escapeHTML(getStatusLabel(order.status))}
                    </span>
                </td>
                <td>
                    <button class="btn btn-sm btn-edit"
                        data-edit="order" data-id="${escapeHTML(order.id)}">
                        ویرایش
                    </button>
                    <button class="btn btn-sm btn-info"
                        data-invoice="${escapeHTML(order.id)}">
                        فاکتور
                    </button>
                    <button class="btn btn-sm btn-danger"
                        data-delete="order" data-id="${escapeHTML(order.id)}">
                        حذف
                    </button>
                </td>
            </tr>
        `;
    }).join("");

    const recent = $("#recentOrdersTable");

    if (recent) {
        recent.innerHTML = [...data.orders]
            .sort((a, b) => String(b.date).localeCompare(String(a.date)))
            .slice(0, 5)
            .map(order => `
                <tr>
                    <td>${escapeHTML(order.invoiceNumber)}</td>
                    <td>${escapeHTML(order.customerName || "-")}</td>
                    <td>${formatMoney(order.total)}</td>
                    <td>${escapeHTML(getStatusLabel(order.status))}</td>
                </tr>
            `).join("");
    }
}

/* =========================================
   ثبت پرداخت سفارش
   ========================================= */

function openPaymentModal(order) {
    openModal(
        "ثبت پرداخت سفارش",
        `
        <form id="dataForm" data-type="payment">
            <input type="hidden" name="orderId" value="${escapeHTML(order.id)}">

            <p>شماره فاکتور: ${escapeHTML(order.invoiceNumber)}</p>
            <p>مبلغ کل: ${formatMoney(order.total)}</p>
            <p>پرداخت‌شده: ${formatMoney(getOrderPaid(order))}</p>
            <p>مانده: ${formatMoney(getOrderDebt(order))}</p>

            ${field("مبلغ پرداخت", "amount", getOrderDebt(order), "number")}

            ${selectField("روش پرداخت", "method", [
                { value: "cash", label: "نقدی" },
                { value: "card", label: "کارت‌به‌کارت" },
                { value: "pos", label: "دستگاه کارت‌خوان" },
                { value: "bank", label: "واریز بانکی" }
            ], "cash")}

            <button type="submit" class="btn btn-primary">
                ثبت پرداخت
            </button>
        </form>
        `
    );
}

function savePayment(values) {
    const order = data.orders.find(
        item => item.id === values.orderId
    );

    const amount = Number(values.amount);

    if (!order || !Number.isFinite(amount) || amount <= 0) {
        showToast("مبلغ پرداخت معتبر نیست.", "error");
        return false;
    }

    if (amount > getOrderDebt(order)) {
        showToast("مبلغ پرداخت بیشتر از مانده سفارش است.", "error");
        return false;
    }

    order.payments.push({
        id: uid(),
        amount,
        method: values.method,
        date: today()
    });

    order.paid = getOrderPaid(order);
    order.debt = getOrderDebt(order);

    return true;
}

/* =========================================
   امور مالی
   ========================================= */

function openFinanceModal() {
    currentEdit = null;

    openModal(
        "ثبت تراکنش مالی",
        `
        <form id="dataForm" data-type="finance">
            ${field("عنوان تراکنش", "title", "")}

            ${selectField("نوع تراکنش", "type", [
                { value: "income", label: "درآمد" },
                { value: "expense", label: "هزینه" }
            ], "income")}

            ${field("مبلغ", "amount", "", "number")}

            ${selectField("روش پرداخت", "method", [
                { value: "cash", label: "نقدی" },
                { value: "card", label: "کارت‌به‌کارت" },
                { value: "pos", label: "دستگاه کارت‌خوان" },
                { value: "bank", label: "واریز بانکی" }
            ], "cash")}

            <button type="submit" class="btn btn-primary">
                ثبت تراکنش
            </button>
        </form>
        `
    );
}

function saveFinance(values) {
    const amount = Number(values.amount);

    if (!values.title.trim() || !Number.isFinite(amount) || amount <= 0) {
        showToast("عنوان و مبلغ معتبر وارد کنید.", "error");
        return false;
    }

    data.transactions.push({
        id: uid(),
        title: values.title.trim(),
        type: values.type,
        amount,
        method: values.method,
        date: today()
    });

    return true;
}

function renderFinance() {
    const table = $("#financeTable");
    if (!table) return;

    const transactions = [];

    data.transactions.forEach(transaction => {
        transactions.push({
            ...transaction,
            source: "manual"
        });
    });

    data.orders.forEach(order => {
        (order.payments || []).forEach(payment => {
            transactions.push({
                id: payment.id,
                title: `پرداخت فاکتور ${order.invoiceNumber}`,
                type: "income",
                amount: payment.amount,
                method: payment.method,
                date: payment.date,
                source: "order"
            });
        });
    });

    transactions.sort((a, b) =>
        String(b.date).localeCompare(String(a.date))
    );

    table.innerHTML = transactions.map(transaction => `
        <tr>
            <td>${escapeHTML(transaction.title)}</td>
            <td>
                <span class="status ${transaction.type === "income" ? "completed" : "cancelled"}">
                    ${transaction.type === "income" ? "درآمد" : "هزینه"}
                </span>
            </td>
            <td>${formatMoney(transaction.amount)}</td>
            <td>${escapeHTML(getPaymentMethodLabel(transaction.method))}</td>
            <td>${escapeHTML(transaction.date)}</td>
            <td>
                ${transaction.source === "manual" ? `
                    <button class="btn btn-sm btn-danger"
                        data-delete="finance" data-id="${escapeHTML(transaction.id)}">
                        حذف
                    </button>
                ` : "پرداخت سفارش"}
            </td>
        </tr>
    `).join("");
}

/* =========================================
   هشدار موجودی
   ========================================= */

function renderStockAlerts() {
    const container = $("#stockAlerts");
    if (!container) return;

    const lowStock = data.products.filter(
        product => product.stock <= LOW_STOCK_LIMIT
    );

    if (!lowStock.length) {
        container.innerHTML = `
            <div class="alert-item">
                همه محصولات موجودی مناسبی دارند.
            </div>
        `;
        return;
    }

    container.innerHTML = lowStock.map(product => `
        <div class="alert-item">
            <strong>${escapeHTML(product.name)}</strong>
            <span>
                ${
                    product.stock <= 0
                        ? "اتمام موجودی"
                        : `موجودی کم: ${formatNumber(product.stock)}`
                }
            </span>
        </div>
    `).join("");
}

/* =========================================
   داشبورد
   ========================================= */

function renderDashboard() {
    const totalCustomers = $("#totalCustomers");
    const totalProducts = $("#totalProducts");
    const totalOrders = $("#totalOrders");
    const totalIncome = $("#totalIncome");
    const totalDebt = $("#totalDebt");

    if (totalCustomers) {
        totalCustomers.textContent = formatNumber(data.customers.length);
    }

    if (totalProducts) {
        totalProducts.textContent = formatNumber(data.products.length);
    }

    if (totalOrders) {
        totalOrders.textContent = formatNumber(data.orders.length);
    }

    if (totalIncome) {
        totalIncome.textContent = formatMoney(getTotalReceived());
    }

    if (totalDebt) {
        totalDebt.textContent = formatMoney(getTotalDebt());
    }

    renderStockAlerts();
    renderChart();
}

/* =========================================
   نمودار
   ========================================= */

function renderChart() {
    const canvas = $("#incomeChart");
    if (!canvas || typeof Chart === "undefined") return;

    const labels = [];
    const incomeValues = [];
    const expenseValues = [];

    for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);

        const key = [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, "0"),
            String(date.getDate()).padStart(2, "0")
        ].join("-");

        labels.push(key);

        const orderIncome = data.orders.reduce((sum, order) => {
            return sum + (order.payments || [])
                .filter(payment => payment.date === key)
                .reduce((total, payment) => total + Number(payment.amount || 0), 0);
        }, 0);

        const manualIncome = data.transactions
            .filter(item => item.type === "income" && item.date === key)
            .reduce((sum, item) => sum + Number(item.amount || 0), 0);

        const expenses = data.transactions
            .filter(item => item.type === "expense" && item.date === key)
            .reduce((sum, item) => sum + Number(item.amount || 0), 0);

        incomeValues.push(orderIncome + manualIncome);
        expenseValues.push(expenses);
    }

    if (currentChart) {
        currentChart.destroy();
    }

    currentChart = new Chart(canvas, {
        type: "line",
        data: {
            labels,
            datasets: [
                {
                    label: "درآمد",
                    data: incomeValues,
                    borderColor: "#792cff",
                    backgroundColor: "rgba(121,44,255,0.15)",
                    tension: 0.35,
                    fill: true
                },
                {
                    label: "هزینه",
                    data: expenseValues,
                    borderColor: "#168bff",
                    backgroundColor: "rgba(22,139,255,0.10)",
                    tension: 0.35,
                    fill: true
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: {
                        color: "#ffffff"
                    }
                }
            },
            scales: {
                x: {
                    ticks: { color: "#b8c2d8" },
                    grid: { color: "rgba(255,255,255,0.06)" }
                },
                y: {
                    ticks: { color: "#b8c2d8" },
                    grid: { color: "rgba(255,255,255,0.06)" }
                }
            }
        }
    });
}

/* =========================================
   گزارش‌ها و بدهکاران
   ========================================= */

function renderReports() {
    const activeOrders = data.orders.filter(
        order => order.status !== "cancelled"
    );

    const received = getTotalReceived();

    const debtOrders = activeOrders.filter(
        order => getOrderDebt(order) > 0
    );

    const debtCustomers = {};

    debtOrders.forEach(order => {
        const id = order.customerId || order.customerName || "unknown";

        if (!debtCustomers[id]) {
            debtCustomers[id] = {
                name: order.customerName || "مشتری",
                debt: 0,
                orders: 0
            };
        }

        debtCustomers[id].debt += getOrderDebt(order);
        debtCustomers[id].orders += 1;
    });

    const customersList = Object.values(debtCustomers)
        .sort((a, b) => b.debt - a.debt);

    const setText = (id, value) => {
        const element = $(`#${id}`);
        if (element) element.textContent = value;
    };

    setText("reportReceivedAmount", formatMoney(received));
    setText("reportDebtAmount", formatMoney(getTotalDebt()));
    setText("reportDebtOrders", formatNumber(debtOrders.length));
    setText("reportDebtCustomers", formatNumber(customersList.length));
    setText(
        "reportTransactions",
        formatNumber(
            data.transactions.length +
            data.orders.reduce((sum, order) => sum + (order.payments || []).length, 0)
        )
    );

    const table = $("#debtCustomersTable");

    if (table) {
        table.innerHTML = customersList.length
            ? customersList.map(customer => `
                <tr>
                    <td>${escapeHTML(customer.name)}</td>
                    <td>${formatNumber(customer.orders)}</td>
                    <td>${formatMoney(customer.debt)}</td>
                </tr>
            `).join("")
            : `<tr><td colspan="3">مشتری بدهکاری وجود ندارد.</td></tr>`;
    }
}

/* =========================================
   فاکتور
   ========================================= */

function printInvoice(orderId) {
    const order = data.orders.find(item => item.id === orderId);

    if (!order) {
        showToast("سفارش پیدا نشد.", "error");
        return;
    }

    const customer = data.customers.find(
        item => item.id === order.customerId
    );

    const paid = getOrderPaid(order);
    const debt = getOrderDebt(order);

    const invoiceWindow = window.open("", "_blank");

    if (!invoiceWindow) {
        showToast("پنجره چاپ توسط مرورگر مسدود شد.", "error");
        return;
    }

    invoiceWindow.document.write(`
        <!DOCTYPE html>
        <html lang="fa" dir="rtl">
        <head>
            <meta charset="UTF-8">
            <title>فاکتور ${escapeHTML(order.invoiceNumber)}</title>
            <style>
                body {
                    font-family: Tahoma, sans-serif;
                    padding: 30px;
                    direction: rtl;
                    color: #222;
                }
                h1 { text-align: center; }
                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 25px;
                }
                th, td {
                    border: 1px solid #ccc;
                    padding: 12px;
                    text-align: center;
                }
                .summary {
                    margin-top: 25px;
                    line-height: 2.5;
                }
            </style>
        </head>
        <body>
            <h1>VIRA MANAGEMENT</h1>
            <h2>فاکتور فروش</h2>

            <p>شماره فاکتور: ${escapeHTML(order.invoiceNumber)}</p>
            <p>تاریخ: ${escapeHTML(order.date)}</p>
            <p>مشتری: ${escapeHTML(customer?.name || order.customerName || "-")}</p>

            <table>
                <thead>
                    <tr>
                        <th>محصول</th>
                        <th>تعداد</th>
                        <th>قیمت واحد</th>
                        <th>مبلغ کل</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>${escapeHTML(order.productName)}</td>
                        <td>${formatNumber(order.quantity)}</td>
                        <td>${formatMoney(order.price)}</td>
                        <td>${formatMoney(order.total)}</td>
                    </tr>
                </tbody>
            </table>

            <div class="summary">
                <p>مبلغ کل: ${formatMoney(order.total)}</p>
                <p>پرداخت‌شده: ${formatMoney(paid)}</p>
                <p>مانده: ${formatMoney(debt)}</p>
            </div>

            <script>
                window.onload = function() {
                    window.print();
                };
            <\/script>
        </body>
        </html>
    `);

    invoiceWindow.document.close();
}

/* =========================================
   حذف اطلاعات
   ========================================= */

function deleteItem(type, id) {
    if (type === "order") {
        const order = data.orders.find(item => item.id === id);

        if (!order) return;

        if (getOrderPaid(order) > 0) {
            showToast(
                "این سفارش پرداخت دارد و برای حفظ سوابق مالی قابل حذف نیست.",
                "error"
            );
            return;
        }

        if (order.status !== "cancelled") {
            const product = data.products.find(
                item => item.id === order.productId
            );

            if (product) {
                product.stock += Number(order.quantity || 0);
            }
        }
    }

    if (type === "finance") {
        data.transactions = data.transactions.filter(
            item => item.id !== id
        );
    } else {
        const collection = getCollection(type);

        const index = collection.findIndex(item => item.id === id);

        if (index !== -1) collection.splice(index, 1);
    }

    saveData();
    renderAll();

    showToast("اطلاعات با موفقیت حذف شد.");
}

/* =========================================
   پشتیبان‌گیری
   ========================================= */

function exportBackup() {
    const backup = {
        version: "3.1.0",
        createdAt: new Date().toISOString(),
        data
    };

    const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `VIRA-MANAGEMENT-${today()}.json`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

    showToast("فایل پشتیبان آماده شد.");
}

function restoreData(file) {
    if (!file) return;

    const reader = new FileReader();

    reader.onload = event => {
        try {
            const parsed = JSON.parse(event.target.result);
            const restored = parsed.data || parsed;

            if (
                !Array.isArray(restored.customers) ||
                !Array.isArray(restored.products) ||
                !Array.isArray(restored.orders)
            ) {
                throw new Error("ساختار فایل پشتیبان معتبر نیست.");
            }

            if (!confirmAction(
                "با بازیابی پشتیبان، اطلاعات فعلی جایگزین می‌شوند. ادامه می‌دهید؟"
            )) {
                return;
            }

            data = {
                customers: restored.customers || [],
                products: restored.products || [],
                orders: restored.orders || [],
                transactions: restored.transactions || []
            };

            migrateData();
            saveData();
            renderAll();

            showToast("اطلاعات با موفقیت بازیابی شد.");
        } catch (error) {
            console.error(error);
            showToast("فایل پشتیبان معتبر نیست.", "error");
        }
    };

    reader.readAsText(file);
}

/* =========================================
   مدیریت رویداد فرم‌ها
   ========================================= */

function handleFormSubmit(event) {
    const form = event.target.closest("#dataForm");
    if (!form) return;

    event.preventDefault();

    if (!form.reportValidity()) return;

    const values = getFormValues(form);
    const type = form.dataset.type;

    let success = false;

    switch (type) {
        case "customer":
            success = saveCustomer(values);
            break;

        case "product":
            success = saveProduct(values);
            break;

        case "order":
            success = saveOrder(values);
            break;

        case "payment":
            success = savePayment(values);
            break;

        case "finance":
            success = saveFinance(values);
            break;
    }

    if (!success) return;

    saveData();
    closeModal();
    renderAll();

    showToast("اطلاعات با موفقیت ثبت شد.");
}

/* =========================================
   مدیریت کلیک‌ها
   ========================================= */

function handleDocumentClick(event) {
    const button = event.target.closest("button, a");

    if (!button) return;

    if (button.matches("[data-action]")) {
        const action = button.dataset.action;

        switch (action) {
            case "add-customer":
                openCustomerModal();
                break;

            case "add-product":
                openProductModal();
                break;

            case "add-order":
                openOrderModal();
                break;

            case "add-finance":
                openFinanceModal();
                break;

            case "close-modal":
                closeModal();
                break;
        }
    }

    if (button.dataset.edit) {
        const type = button.dataset.edit;
        const id = button.dataset.id;
        const item = getCollection(type).find(
            entry => entry.id === id
        );

        if (!item) return;

        if (type === "customer") openCustomerModal(item);
        if (type === "product") openProductModal(item);
        if (type === "order") openOrderModal(item);
    }

    if (button.dataset.delete) {
        const type = button.dataset.delete;
        const id = button.dataset.id;

        if (confirmAction("آیا از حذف این مورد مطمئن هستید؟")) {
            deleteItem(type, id);
        }
    }

    if (button.dataset.invoice) {
        printInvoice(button.dataset.invoice);
    }

    if (button.dataset.pay) {
        const order = data.orders.find(
            item => item.id === button.dataset.pay
        );

        if (order) openPaymentModal(order);
    }

    if (button.id === "closeModal") {
        closeModal();
    }

    if (button.id === "exportBackup") {
        exportBackup();
    }

    if (button.id === "importBackup") {
        $("#backupFile")?.click();
    }
}

/* =========================================
   رندر تمام بخش‌ها
   ========================================= */

function renderAll() {
    renderCustomers();
    renderProducts();
    renderOrders();
    renderFinance();
    renderDashboard();
    renderReports();
}

/* =========================================
   راه‌اندازی برنامه
   ========================================= */

document.addEventListener("DOMContentLoaded", () => {
    loadData();

    initNavigation();

    renderAll();

    document.addEventListener("click", handleDocumentClick);
    document.addEventListener("submit", handleFormSubmit);

    const backupFile = $("#backupFile");

    if (backupFile) {
        backupFile.addEventListener("change", event => {
            const file = event.target.files?.[0];

            if (file) restoreData(file);

            event.target.value = "";
        });
    }

    const modal = $("#modal");

    if (modal) {
        modal.addEventListener("click", event => {
            if (event.target === modal) closeModal();
        });
    }

    console.log("VIRA MANAGEMENT نسخه 3.1 اجرا شد.");
});