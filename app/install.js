// Install banner for the web app. Android and desktop Chrome fire beforeinstallprompt; iOS Safari
// has no such event, so it gets the two taps to follow. Not shown inside the installed app, and a
// dismissal is remembered for 14 days.
(() => {
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const KEY = "dorak.install.dismissed";
  const dismissed = () => Date.now() - Number(localStorage.getItem(KEY) || 0) < 14 * 864e5;
  if (standalone || dismissed()) return;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const safari = ios && /safari/i.test(navigator.userAgent) && !/crios|fxios|edgios/i.test(navigator.userAgent);
  let saved = null;
  const css = document.createElement("style");
  css.textContent =
    ".install{position:fixed;inset:auto 12px 12px 12px;z-index:50;max-width:420px;margin:auto;display:flex;align-items:center;gap:12px;padding:14px 16px;border-radius:20px;background:#1c1d24;color:#f2f1e9;box-shadow:0 0 0 1px #ffffff1f,0 12px 40px #0009;font:600 15px/1.5 inherit;direction:rtl}" +
    ".install img{width:44px;height:44px;border-radius:12px;flex:none}.install div{flex:1}.install small{display:block;font-weight:400;opacity:.75}" +
    ".install button{font:inherit;border:0;border-radius:14px;padding:10px 16px;background:#ceff46;color:#111216;cursor:pointer}.install button.x{background:none;color:inherit;opacity:.6;padding:6px 10px}";
  document.head.append(css);
  const show = (note, action) => {
    if (document.querySelector(".install")) return;
    const box = document.createElement("div");
    box.className = "install";
    box.setAttribute("role", "dialog");
    box.innerHTML =
      '<img src="icons/icon-192.png" alt=""><div>ثبّت دورك على موبايلك<small>' + note + "</small></div>" +
      (action ? '<button class="go">ثبّت</button>' : "") + '<button class="x" aria-label="إغلاق">✕</button>';
    box.querySelector(".x").onclick = () => {
      localStorage.setItem(KEY, Date.now());
      box.remove();
    };
    if (action) box.querySelector(".go").onclick = action;
    document.body.append(box);
  };
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    saved = e;
    show("زي أي تطبيق، من غير متجر", async () => {
      saved.prompt();
      await saved.userChoice;
      saved = null;
      document.querySelector(".install")?.remove();
    });
  });
  addEventListener("appinstalled", () => document.querySelector(".install")?.remove());
  if (safari) addEventListener("load", () => setTimeout(() => show("دوس مشاركة، وبعدين «أضف إلى الشاشة الرئيسية»"), 2500));
})();
