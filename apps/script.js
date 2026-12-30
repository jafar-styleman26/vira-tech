
"use strict";

/* =====================================
   VIRA AI - VERSION 1.0
   ===================================== */

const $ = id => document.getElementById(id);

const userInput = $("userInput");
const chatMessages = $("chatMessages");
const welcome = $("welcome");

let currentMode = "chat";
let conversations = [];
let toastTimer;

/* =====================================
   TOAST
   ===================================== */

function showToast(message) {
    const toast = $("toast");
    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2500);
}

/* =====================================
   NAVIGATION
   ===================================== */

const modeTitles = {
    chat: "گفتگوی هوشمند",
    content: "تولید محتوا",
    caption: "تولید کپشن",
    ideas: "ایده‌پردازی",
    summary: "خلاصه‌سازی متن"
};

const modeDescriptions = {
    chat: "هر سؤالی داری اینجا بنویس.",
    content: "موضوع و نوع محتوای مورد نظرت رو وارد کن.",
    caption: "برای محصول یا کسب‌وکارت کپشن بساز.",
    ideas: "برای کسب‌وکارت ایده‌های تازه پیدا کن.",
    summary: "متنت رو وارد کن تا خلاصه‌اش کنیم."
};

function setMode(mode) {
    if (!modeTitles[mode]) return;

    currentMode = mode;

    document.querySelectorAll(".nav-link").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.mode === mode
        );
    });

    $("modeTitle").textContent = modeTitles[mode];
    userInput.placeholder = modeDescriptions[mode];

    const prompts = {
        chat: "سلام! چطور می‌تونم کمکت کنم؟",
        content: "مثلاً: برای فروشگاه اینترنتی من یک مقاله درباره محصولات آرایشی بنویس.",
        caption: "مثلاً: برای معرفی یک محصول جدید کپشن اینستاگرام بنویس.",
        ideas: "مثلاً: ۱۰ ایده برای رشد فروش کسب‌وکارم بده.",
        summary: "متنی که می‌خواهی خلاصه شود را وارد کن."
    };

    userInput.placeholder = prompts[mode];
}

document.querySelectorAll(".nav-link").forEach(button => {
    button.addEventListener("click", () => {
        setMode(button.dataset.mode);
    });
});

/* =====================================
   MESSAGE RENDERING
   ===================================== */

function addMessage(role, content) {
    welcome.style.display = "none";

    const message = document.createElement("div");
    message.className = `message ${role}`;

    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = role === "user" ? "شما" : "V";

    const body = document.createElement("div");
    body.className = "message-content";
    body.textContent = content;

    message.append(avatar, body);
    chatMessages.appendChild(message);

    chatMessages.scrollTop = chatMessages.scrollHeight;

    return message;
}

/* =====================================
   LOCAL RESPONSE ENGINE
   ===================================== */

// این بخش فعلاً پاسخ‌های آزمایشی و محلی تولید می‌کند.
// برای پاسخ هوش مصنوعی واقعی باید بعداً API امن متصل شود.

function generateLocalResponse(message, mode) {
    const text = message.trim();

    if (mode === "summary") {
        if (text.length < 80) {
            return "متن واردشده کوتاه است. برای خلاصه‌سازی بهتر، یک متن طولانی‌تر ارسال کن.";
        }

        const sentences = text
            .split(/(?<=[.!؟?])\s+/)
            .filter(sentence => sentence.trim());

        const summary = sentences.slice(
            0,
            Math.max(2, Math.ceil(sentences.length / 3))
        );

        return "خلاصه اولیه متن:\n\n" + summary.join("\n\n") +
            "\n\nتوجه: این یک خلاصه‌سازی ساده و محلی است، نه تحلیل هوش مصنوعی واقعی.";
    }

    if (mode === "caption") {
        return `✨ ${text}\n\nکیفیت، زیبایی و تجربه‌ای متفاوت!\n\nبرای اطلاعات بیشتر با ما در ارتباط باشید.\n\n#کسب_و_کار #محصولات #خرید`;
    }

    if (mode === "content") {
        return `عنوان پیشنهادی:\n${text}\n\nمقدمه:\nامروزه توجه به این موضوع می‌تواند نقش مهمی در رشد و پیشرفت کسب‌وکارها داشته باشد.\n\nبخش اول:\nدر این زمینه باید نیاز مخاطبان را شناخت و راهکارهای مناسب را انتخاب کرد.\n\nبخش دوم:\nبرنامه‌ریزی، کیفیت و استمرار از عوامل مهم موفقیت هستند.\n\nجمع‌بندی:\nبا انتخاب روش درست و اجرای اصولی می‌توان به نتایج بهتری رسید.\n\nتوجه: این یک الگوی اولیه تولید محتوا است.`;
    }

    if (mode === "ideas") {
        return `۱۰ ایده اولیه برای موضوع «${text}»:\n\n۱. معرفی محصولات یا خدمات\n۲. آموزش نکات کاربردی\n۳. انتشار تجربه مشتریان\n۴. مقایسه محصولات\n۵. معرفی پشت صحنه کسب‌وکار\n۶. پاسخ به سؤالات متداول\n۷. ارائه پیشنهاد ویژه\n۸. انتشار محتوای آموزشی کوتاه\n۹. معرفی مزیت‌های رقابتی\n۱۰. انتشار داستان شکل‌گیری کسب‌وکار\n\nاین پیشنهادها الگوهای اولیه هستند و بر اساس اطلاعات محدود موضوع ساخته شده‌اند.`;
    }

    const lower = text.toLowerCase();

    if (/سلام|درود|hello|hi/.test(lower)) {
        return "سلام! 👋 به VIRA AI خوش آمدی.\n\nمن دستیار آزمایشی ویرا تک هستم. می‌تونی از ابزارهای تولید محتوا، کپشن، ایده‌پردازی و خلاصه‌سازی استفاده کنی.";
    }

    if (/ویرا|vira/.test(lower)) {
        return "VIRA TECH مجموعه‌ای از پروژه‌های دیجیتال است که شامل VIRA MANAGEMENT، VIRA DOCS، VIRA CRM، VIRA TOOLS و VIRA AI می‌شود.\n\nچطور می‌تونم در مورد این پروژه‌ها کمکت کنم؟";
    }

    if (/کمک|راهنما/.test(lower)) {
        return "می‌تونی از من برای این کارها استفاده کنی:\n\n• تولید محتوای اولیه\n• نوشتن کپشن تبلیغاتی\n• ایده‌پردازی کسب‌وکار\n• خلاصه‌سازی ساده متن\n• گفتگوی آزمایشی\n\nبرای امکانات واقعی هوش مصنوعی، اتصال API لازم است.";
    }

    return `پیامت دریافت شد:\n\n«${text}»\n\nدر نسخه فعلی VIRA AI موتور پاسخ‌گویی محلی و آزمایشی فعال است. برای دریافت پاسخ‌های هوشمند واقعی باید API هوش مصنوعی را به یک بک‌اند امن متصل کنیم.`;
}

/* =====================================
   SEND MESSAGE
   ===================================== */

function sendMessage() {
    const message = userInput.value.trim();

    if (!message) {
        showToast("لطفاً ابتدا پیامت رو بنویس.");
        return;
    }

    addMessage("user", message);

    conversations.push({
        role: "user",
        content: message,
        mode: currentMode,
        date: new Date().toISOString()
    });

    userInput.value = "";
    userInput.style.height = "auto";

    $("sendBtn").disabled = true;
    $("sendBtn").textContent = "...";

    const response = generateLocalResponse(message, currentMode);

    const loading = addMessage("ai", "در حال آماده‌سازی پاسخ...");

    setTimeout(() => {
        const content = loading.querySelector(".message-content");
        content.textContent = response;

        conversations.push({
            role: "assistant",
            content: response,
            mode: currentMode,
            date: new Date().toISOString()
        });

        $("sendBtn").disabled = false;
        $("sendBtn").textContent = "➤";

        chatMessages.scrollTop = chatMessages.scrollHeight;
    }, 500);
}

$("sendBtn").addEventListener("click", sendMessage);

userInput.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
    }
});

userInput.addEventListener("input", () => {
    userInput.style.height = "auto";
    userInput.style.height = Math.min(userInput.scrollHeight, 160) + "px";
});

/* =====================================
   NEW CHAT
   ===================================== */

$("newChatBtn").addEventListener("click", () => {
    chatMessages.innerHTML = "";
    conversations = [];

    welcome.style.display = "block";

    userInput.value = "";
    userInput.style.height = "auto";

    setMode("chat");

    showToast("گفتگوی جدید شروع شد.");
});

/* =====================================
   SUGGESTIONS
   ===================================== */

document.querySelectorAll("[data-prompt]").forEach(button => {
    button.addEventListener("click", () => {
        userInput.value = button.dataset.prompt;
        userInput.focus();
        userInput.style.height = "auto";
        userInput.style.height = Math.min(userInput.scrollHeight, 160) + "px";
    });
});

/* =====================================
   INITIALIZATION
   ===================================== */

setMode("chat");

console.log("VIRA AI v1.0 initialized.");