
"use strict";

/* =========================================
   VIRA TOOLS 2.0
   ابزارها + حساب کاربری + اشتراک + کسب‌وکار
   ========================================= */

const STORAGE = {
    user: "vira_tools_user",
    plan: "vira_tools_plan",
    payments: "vira_tools_payments",
    requests: "vira_tools_business_requests"
};

/* =========================================
   ابزارهای عمومی
   ========================================= */

const $ = (id) => document.getElementById(id);

function showToast(message) {
    const toast = $("toast");
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2500);
}

function readStorage(key, fallback = null) {
    try {
        const value = localStorage.getItem(key);
        return value === null ? fallback : JSON.parse(value);
    } catch {
        return fallback;
    }
}

function writeStorage(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

/* =========================================
   مدیریت صفحات و منو
   ========================================= */

const pageTitles = {
    dashboard: "داشبورد",
    qrcode: "ساخت QR Code",
    password: "تولید رمز عبور",
    calculator: "ماشین حساب",
    text: "ابزار متن",
    counter: "شمارش متن",
    account: "حساب کاربری",
    plans: "پلن‌های اشتراک",
    subscription: "اشتراک من",
    payments: "پرداخت‌ها",
    business: "نسخه اختصاصی کسب‌وکار"
};

function openTool(toolName) {
    const target = $(toolName);

    if (!target || !target.classList.contains("tool-section")) {
        return;
    }

    document.querySelectorAll(".tool-section").forEach(section => {
        section.classList.remove("active");
    });

    document.querySelectorAll(".nav-link").forEach(link => {
        link.classList.toggle(
            "active",
            link.dataset.tool === toolName
        );
    });

    target.classList.add("active");

    if ($("pageTitle")) {
        $("pageTitle").textContent = pageTitles[toolName] || "VIRA TOOLS";
    }
}

document.querySelectorAll(".nav-link[data-tool]").forEach(link => {
    link.addEventListener("click", event => {
        event.preventDefault();
        openTool(link.dataset.tool);
    });
});

document.querySelectorAll("[data-open-tool]").forEach(button => {
    button.addEventListener("click", () => {
        openTool(button.dataset.openTool);
    });
});

/* =========================================
   QR CODE
   ========================================= */

const generateQR = $("generateQR");

if (generateQR) {
    generateQR.addEventListener("click", () => {
        const input = $("qrInput")?.value.trim();
        const result = $("qrResult");

        if (!input) {
            showToast("لطفاً متن یا لینک را وارد کنید");
            return;
        }

        const image = document.createElement("img");
        image.alt = "QR Code";
        image.src =
            "https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=" +
            encodeURIComponent(input);

        image.onerror = () => {
            result.textContent = "ساخت QR Code ناموفق بود. اتصال اینترنت را بررسی کنید.";
        };

        result.replaceChildren();

        const title = document.createElement("p");
        title.textContent = "QR Code شما آماده است:";
        result.append(title, image);

        const download = document.createElement("a");
        download.href = image.src;
        download.target = "_blank";
        download.rel = "noopener";
        download.textContent = "مشاهده یا ذخیره تصویر QR";
        download.style.display = "block";
        download.style.textAlign = "center";
        download.style.color = "#a98aff";
        download.style.marginTop = "12px";

        result.append(download);
        showToast("درخواست ساخت QR Code ارسال شد");
    });
}

/* =========================================
   تولید رمز عبور
   ========================================= */

const generatePassword = $("generatePassword");

if (generatePassword) {
    generatePassword.addEventListener("click", () => {
        const length = Math.max(
            4,
            Math.min(64, Number($("passwordLength")?.value) || 16)
        );

        const groups = [];

        if ($("includeUpper")?.checked) {
            groups.push("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
        }

        if ($("includeLower")?.checked) {
            groups.push("abcdefghijklmnopqrstuvwxyz");
        }

        if ($("includeNumbers")?.checked) {
            groups.push("0123456789");
        }

        if ($("includeSymbols")?.checked) {
            groups.push("!@#$%^&*()_+-=[]{};:,.?");
        }

        if (groups.length === 0) {
            showToast("حداقل یک نوع کاراکتر انتخاب کنید");
            return;
        }

        if (!window.crypto?.getRandomValues) {
            showToast("مرورگر شما تولید رمز امن را پشتیبانی نمی‌کند");
            return;
        }

        const allCharacters = groups.join("");
        const randomValues = new Uint32Array(length);
        crypto.getRandomValues(randomValues);

        const password = [];

        groups.forEach((group, index) => {
            const random = new Uint32Array(1);
            crypto.getRandomValues(random);
            password.push(group[random[0] % group.length]);
        });

        while (password.length < length) {
            const random = new Uint32Array(1);
            crypto.getRandomValues(random);
            password.push(
                allCharacters[random[0] % allCharacters.length]
            );
        }

        for (let i = password.length - 1; i > 0; i--) {
            const random = new Uint32Array(1);
            crypto.getRandomValues(random);

            const j = random[0] % (i + 1);
            [password[i], password[j]] = [password[j], password[i]];
        }

        $("passwordResult").textContent = password.join("");
        showToast("رمز عبور ساخته شد");
    });
}

const copyPassword = $("copyPassword");

if (copyPassword) {
    copyPassword.addEventListener("click", async () => {
        const password = $("passwordResult")?.textContent.trim();

        if (!password) {
            showToast("ابتدا یک رمز عبور تولید کنید");
            return;
        }

        try {
            await navigator.clipboard.writeText(password);
            showToast("رمز عبور کپی شد");
        } catch {
            showToast("کپی خودکار در این مرورگر در دسترس نیست");
        }
    });
}

/* =========================================
   ماشین حساب
   ========================================= */

const calcDisplay = $("calcDisplay");

function calculateExpression(expression) {
    const tokens = expression.match(
        /(?:\d+\.?\d*|\.\d+)|[()+\-*/]/g
    );

    if (!tokens || tokens.join("") !== expression.replace(/\s/g, "")) {
        throw new Error("عبارت نامعتبر است");
    }

    let position = 0;

    function parseExpression() {
        let value = parseTerm();

        while (tokens[position] === "+" || tokens[position] === "-") {
            const operator = tokens[position++];
            const right = parseTerm();

            value = operator === "+"
                ? value + right
                : value - right;
        }

        return value;
    }

    function parseTerm() {
        let value = parseFactor();

        while (tokens[position] === "*" || tokens[position] === "/") {
            const operator = tokens[position++];
            const right = parseFactor();

            if (operator === "/" && right === 0) {
                throw new Error("تقسیم بر صفر مجاز نیست");
            }

            value = operator === "*"
                ? value * right
                : value / right;
        }

        return value;
    }

    function parseFactor() {
        if (tokens[position] === "+") {
            position++;
            return parseFactor();
        }

        if (tokens[position] === "-") {
            position++;
            return -parseFactor();
        }

        if (tokens[position] === "(") {
            position++;
            const value = parseExpression();

            if (tokens[position] !== ")") {
                throw new Error("پرانتزها کامل نیستند");
            }

            position++;
            return value;
        }

        const token = tokens[position++];

        if (!token || !/^(?:\d+\.?\d*|\.\d+)$/.test(token)) {
            throw new Error("عبارت نامعتبر است");
        }

        return Number(token);
    }

    const result = parseExpression();

    if (position !== tokens.length || !Number.isFinite(result)) {
        throw new Error("محاسبه امکان‌پذیر نیست");
    }

    return result;
}

document.querySelectorAll("[data-calc]").forEach(button => {
    button.addEventListener("click", () => {
        if (!calcDisplay) return;

        const value = button.dataset.calc;

        if (value === "clear") {
            calcDisplay.value = "";
            return;
        }

        if (value === "delete") {
            calcDisplay.value = calcDisplay.value.slice(0, -1);
            return;
        }

        if (value === "=") {
            try {
                const result = calculateExpression(calcDisplay.value);
                calcDisplay.value = String(
                    Number(result.toFixed(10))
                );
            } catch (error) {
                showToast(error.message || "خطا در محاسبه");
            }
            return;
        }

        calcDisplay.value += value;
    });
});

/* =========================================
   ویرایش متن
   ========================================= */

$("upperText")?.addEventListener("click", () => {
    if (!$("textEditor")) return;

    $("textEditor").value =
        $("textEditor").value.toUpperCase();

    showToast("متن به حروف بزرگ تبدیل شد");
});

$("lowerText")?.addEventListener("click", () => {
    if (!$("textEditor")) return;

    $("textEditor").value =
        $("textEditor").value.toLowerCase();

    showToast("متن به حروف کوچک تبدیل شد");
});

$("removeSpaces")?.addEventListener("click", () => {
    if (!$("textEditor")) return;

    $("textEditor").value =
        $("textEditor").value
            .split("\n")
            .map(line => line.trim().replace(/\s+/g, " "))
            .join("\n");

    showToast("فاصله‌های اضافی حذف شدند");
});

$("clearText")?.addEventListener("click", () => {
    if (!$("textEditor")) return;

    $("textEditor").value = "";
    showToast("متن پاک شد");
});

/* =========================================
   شمارش متن
   ========================================= */

function updateTextCounter() {
    const input = $("counterInput");
    if (!input) return;

    const text = input.value;

    const words = text.trim()
        ? text.trim().split(/\s+/).length
        : 0;

    const characters = text.length;

    const sentences = (
        text.match(/[.!?؟؛]+/g) || []
    ).length;

    const paragraphs = text.trim()
        ? text.split(/\n\s*\n/).filter(item => item.trim()).length
        : 0;

    $("wordCount").textContent = words;
    $("charCount").textContent = characters;
    $("sentenceCount").textContent = sentences;
    $("paragraphCount").textContent = paragraphs;
}

$("counterInput")?.addEventListener("input", updateTextCounter);

/* =========================================
   حساب کاربری - حالت نمایشی
   ========================================= */

function getUser() {
    return readStorage(STORAGE.user, null);
}

function updateAccountUI() {
    const user = getUser();

    const authArea = $("authArea");
    const profileArea = $("profileArea");

    if (user) {
        authArea.hidden = true;
        profileArea.hidden = false;

        $("profileName").textContent = user.name;
        $("profileEmail").textContent = user.email;
        $("headerUsername").textContent = user.name;

        $("profilePlan").textContent =
            readStorage(STORAGE.plan, "free") === "pro"
                ? "حرفه‌ای (نمایشی)"
                : "رایگان";
    } else {
        authArea.hidden = false;
        profileArea.hidden = true;
        $("headerUsername").textContent = "کاربر مهمان";
    }

    updateSubscriptionUI();
}

function validateAccount(name, email, password) {
    if (!name || !email || !password) {
        showToast("لطفاً تمام فیلدها را تکمیل کنید");
        return false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showToast("ایمیل معتبر وارد کنید");
        return false;
    }

    if (password.length < 6) {
        showToast("رمز عبور باید حداقل ۶ کاراکتر باشد");
        return false;
    }

    return true;
}

$("registerBtn")?.addEventListener("click", () => {
    const name = $("authName").value.trim();
    const email = $("authEmail").value.trim().toLowerCase();
    const password = $("authPassword").value;

    if (!validateAccount(name, email, password)) return;

    writeStorage(STORAGE.user, {
        name,
        email,
        password
    });

    writeStorage(STORAGE.plan, "free");

    $("authPassword").value = "";

    updateAccountUI();
    showToast("حساب نمایشی ساخته شد");
});

$("loginBtn")?.addEventListener("click", () => {
    const email = $("authEmail").value.trim().toLowerCase();
    const password = $("authPassword").value;
    const user = getUser();

    if (!email || !password) {
        showToast("ایمیل و رمز عبور را وارد کنید");
        return;
    }

    if (!user || user.email !== email || user.password !== password) {
        showToast("اطلاعات ورود صحیح نیست");
        return;
    }

    $("authPassword").value = "";
    updateAccountUI();
    showToast("ورود نمایشی موفق بود");
});

$("logoutBtn")?.addEventListener("click", () => {
    localStorage.removeItem(STORAGE.user);
    updateAccountUI();
    showToast("از حساب خارج شدید");
});

/* =========================================
   پلن‌ها و اشتراک
   ========================================= */

function updateSubscriptionUI() {
    const plan = readStorage(STORAGE.plan, "free");
    const isPro = plan === "pro";

    if ($("currentPlan")) {
        $("currentPlan").textContent =
            isPro ? "حرفه‌ای (نمایشی)" : "رایگان";
    }

    if ($("subscriptionStatus")) {
        $("subscriptionStatus").textContent =
            isPro ? "انتخاب شده - در انتظار فعال‌سازی واقعی" : "فعال";
    }

    if ($("subscriptionEnd")) {
        $("subscriptionEnd").textContent =
            isPro ? "پس از اتصال سامانه اشتراک مشخص می‌شود" : "-";
    }

    if ($("profilePlan")) {
        $("profilePlan").textContent =
            isPro ? "حرفه‌ای (نمایشی)" : "رایگان";
    }
}

document.querySelectorAll("[data-plan]").forEach(button => {
    button.addEventListener("click", () => {
        const plan = button.dataset.plan;

        if (!["free", "pro"].includes(plan)) return;

        if (plan === "pro" && !getUser()) {
            showToast("ابتدا ثبت‌نام یا وارد حساب شوید");
            openTool("account");
            return;
        }

        writeStorage(STORAGE.plan, plan);
        updateSubscriptionUI();

        if (plan === "pro") {
            showToast("پلن حرفه‌ای انتخاب شد؛ پرداخت هنوز فعال نیست");
            openTool("payments");
        } else {
            showToast("پلن رایگان انتخاب شد");
            openTool("subscription");
        }
    });
});

/* =========================================
   پرداخت‌ها
   ========================================= */

function updatePaymentHistory() {
    const history = $("paymentHistory");
    if (!history) return;

    const payments = readStorage(STORAGE.payments, []);

    if (!payments.length) {
        history.textContent = "هنوز پرداختی ثبت نشده است.";
        return;
    }

    history.replaceChildren();

    payments.forEach(payment => {
        const item = document.createElement("p");
        item.textContent =
            `${payment.title} - ${payment.date} - ${payment.status}`;

        item.style.padding = "10px 0";
        item.style.borderBottom = "1px solid rgba(255,255,255,0.08)";

        history.append(item);
    });
}

/* =========================================
   درخواست نسخه اختصاصی
   ========================================= */

$("businessForm")?.addEventListener("submit", event => {
    event.preventDefault();

    const request = {
        businessName: $("businessName").value.trim(),
        owner: $("businessOwner").value.trim(),
        phone: $("businessPhone").value.trim(),
        type: $("businessType").value,
        description: $("businessDescription").value.trim(),
        date: new Date().toLocaleDateString("fa-IR")
    };

    if (!request.businessName || !request.owner || !request.phone || !request.type) {
        showToast("لطفاً اطلاعات ضروری را تکمیل کنید");
        return;
    }

    const requests = readStorage(STORAGE.requests, []);
    requests.push(request);

    writeStorage(STORAGE.requests, requests);

    $("businessForm").reset();

    $("businessMessage").textContent =
        "درخواست شما در این مرورگر ذخیره شد. برای ارسال و پیگیری واقعی، اتصال سرور لازم است.";

    $("businessMessage").style.color = "#19c985";
    $("businessMessage").style.marginTop = "15px";

    showToast("درخواست در این دستگاه ذخیره شد");
});

/* =========================================
   راه‌اندازی اولیه
   ========================================= */

document.addEventListener("DOMContentLoaded", () => {
    updateAccountUI();
    updatePaymentHistory();
    updateTextCounter();
});

updateAccountUI();
updatePaymentHistory();
/* =========================================
   VIRA TOOLS - REAL BACKEND CONNECTION
   ========================================= */

(() => {
    "use strict";

    let serverUser = null;

    async function apiRequest(url, method = "GET", data = null) {
        const options = {
            method,
            credentials: "same-origin",
            headers: {}
        };

        if (data !== null) {
            options.headers["Content-Type"] = "application/json";
            options.body = JSON.stringify(data);
        }

        const response = await fetch(url, options);
        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(result.message || "خطا در ارتباط با سرور");
        }

        return result;
    }

    function showServerUser(user) {
        serverUser = user;

        const authArea = document.getElementById("authArea");
        const profileArea = document.getElementById("profileArea");

        if (user) {
            if (authArea) authArea.hidden = true;
            if (profileArea) profileArea.hidden = false;

            if ($("profileName")) $("profileName").textContent = user.name;
            if ($("profileEmail")) $("profileEmail").textContent = user.email;
            if ($("headerUsername")) $("headerUsername").textContent = user.name;
            if ($("profilePlan")) $("profilePlan").textContent = "رایگان";
            if ($("currentPlan")) $("currentPlan").textContent = "رایگان";
            if ($("subscriptionStatus")) $("subscriptionStatus").textContent = "فعال";
            if ($("subscriptionEnd")) $("subscriptionEnd").textContent = "-";
        } else {
            if (authArea) authArea.hidden = false;
            if (profileArea) profileArea.hidden = true;
            if ($("headerUsername")) $("headerUsername").textContent = "کاربر مهمان";
            if ($("currentPlan")) $("currentPlan").textContent = "رایگان";
            if ($("subscriptionStatus")) $("subscriptionStatus").textContent = "فعال";
            if ($("subscriptionEnd")) $("subscriptionEnd").textContent = "-";
        }
    }

    async function syncAccount() {
        try {
            const result = await apiRequest("/api/me");
            showServerUser(result.user);
        } catch {
            showServerUser(null);
        }
    }

    // حذف اطلاعات حساب نمایشی و رمزهای ذخیره‌شده قبلی
    localStorage.removeItem("vira_tools_user");
    localStorage.removeItem("vira_tools_plan");

    // ثبت‌نام و ورود واقعی
    document.addEventListener("click", async event => {
        const register = event.target.closest("#registerBtn");
        const login = event.target.closest("#loginBtn");
        const logout = event.target.closest("#logoutBtn");

        if (!register && !login && !logout) return;

        event.preventDefault();
        event.stopImmediatePropagation();

        try {
            if (register || login) {
                const name = $("authName")?.value.trim() || "";
                const email = $("authEmail")?.value.trim().toLowerCase() || "";
                const password = $("authPassword")?.value || "";

                if (!email || !password) {
                    showToast("ایمیل و رمز عبور را وارد کنید.");
                    return;
                }

                if (register && name.length < 2) {
                    showToast("نام باید حداقل ۲ حرف باشد.");
                    return;
                }

                if (password.length < 8) {
                    showToast("رمز عبور باید حداقل ۸ کاراکتر باشد.");
                    return;
                }

                const result = await apiRequest(
                    register ? "/api/register" : "/api/login",
                    "POST",
                    register
                        ? { name, email, password }
                        : { email, password }
                );

                $("authPassword").value = "";
                showServerUser(result.user);
                showToast(register ? "ثبت‌نام با موفقیت انجام شد." : "ورود موفقیت‌آمیز بود.");
            }

            if (logout) {
                await apiRequest("/api/logout", "POST");
                showServerUser(null);
                showToast("با موفقیت خارج شدید.");
            }
        } catch (error) {
            showToast(error.message);
        }
    }, true);

    // پلن حرفه‌ای بدون پرداخت واقعی فعال نمی‌شود
    document.addEventListener("click", event => {
        const button = event.target.closest("[data-plan]");
        if (!button) return;

        event.preventDefault();
        event.stopImmediatePropagation();

        const plan = button.dataset.plan;

        if (plan === "pro") {
            if (!serverUser) {
                showToast("ابتدا وارد حساب کاربری شوید.");
                openTool("account");
                return;
            }

            showToast("درگاه پرداخت هنوز فعال نشده است؛ اشتراک حرفه‌ای فعال نشد.");
            openTool("payments");
            return;
        }

        if (plan === "free") {
            showToast("پلن رایگان انتخاب شده است.");
            openTool("subscription");
        }
    }, true);

    // ارسال واقعی درخواست نسخه اختصاصی به سرور
    document.addEventListener("submit", async event => {
        if (event.target.id !== "businessForm") return;

        event.preventDefault();
        event.stopImmediatePropagation();

        const request = {
            name: $("businessName")?.value.trim() || "",
            owner: $("businessOwner")?.value.trim() || "",
            phone: $("businessPhone")?.value.trim() || "",
            type: $("businessType")?.value || "",
            description: $("businessDescription")?.value.trim() || ""
        };

        if (Object.values(request).some(value => !value)) {
            showToast("لطفاً تمام فیلدهای فرم را تکمیل کنید.");
            return;
        }

        try {
            const result = await apiRequest(
                "/api/business-requests",
                "POST",
                request
            );

            $("businessForm").reset();

            if ($("businessMessage")) {
                $("businessMessage").textContent = result.message;
                $("businessMessage").style.color = "#19c985";
            }

            showToast("درخواست شما به سرور ارسال شد.");
        } catch (error) {
            showToast(error.message);
        }
    }, true);

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", syncAccount);
    } else {
        syncAccount();
    }
})();