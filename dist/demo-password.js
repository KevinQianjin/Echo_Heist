(() => {
  "use strict";
  const element = id => document.getElementById(id);
  const result = element("owner-result"), code = element("owner-code"), status = element("owner-status");
  const login = element("owner-login"), switchAccount = element("owner-switch"), retry = element("owner-retry");
  const copy = element("copy-code");
  const localTime = new Intl.DateTimeFormat("zh-Hant", {hour: "2-digit", minute: "2-digit", hourCycle: "h23"});
  let pending, timer, deadline = 0;

  function conceal() {
    pending?.abort();
    clearTimeout(timer);
    deadline = 0;
    result.hidden = login.hidden = switchAccount.hidden = retry.hidden = true;
    code.textContent = "";
    copy.textContent = "複製密碼";
    status.textContent = "正在確認帳號…";
  }

  async function refresh() {
    conceal();
    if (document.hidden) return;
    const request = new AbortController();
    pending = request;
    const started = performance.now();
    try {
      const response = await fetch("/api/demo/password", {credentials: "same-origin", cache: "no-store", signal: request.signal});
      if (request.signal.aborted) return;
      if (response.status === 401) {
        status.textContent = "請用這個遊戲的站主 ChatGPT 帳號登入。";
        login.hidden = false;
        return;
      }
      if (response.status === 403) {
        status.textContent = "只有站主帳號可以查看密碼。";
        switchAccount.hidden = false;
        return;
      }
      if (!response.ok) throw new Error("unavailable");
      const data = await response.json();
      if (request.signal.aborted) return;
      if (typeof data.password !== "string" || !Number.isFinite(data.expiresAt) || !Number.isFinite(data.serverNow)) throw new Error("invalid response");
      // Use server time and allow for the round trip, including on devices with an inaccurate clock.
      deadline = started + data.expiresAt - data.serverNow;
      const remaining = deadline - performance.now();
      if (remaining <= 0) { timer = setTimeout(refresh, 150); return; }
      code.textContent = data.password;
      result.hidden = false;
      status.textContent = "有效至本地時間 " + localTime.format(new Date(data.expiresAt)) + "，到期會自動更新。";
      timer = setTimeout(refresh, remaining);
    } catch {
      if (request.signal.aborted) return;
      status.textContent = "目前無法取得密碼，請確認網絡連線。";
      retry.hidden = false;
      timer = setTimeout(refresh, 30000);
    }
  }

  copy.onclick = async () => {
    if (performance.now() >= deadline || !code.textContent) { refresh(); return; }
    const value = code.textContent;
    try {
      await navigator.clipboard.writeText(value);
      if (code.textContent === value) copy.textContent = "已複製";
    } catch {
      if (code.textContent !== value) return;
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copy.textContent = "請複製已選取的密碼";
    }
  };
  retry.onclick = refresh;
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("focus", refresh);
  window.addEventListener("online", refresh);
  window.addEventListener("pagehide", conceal);
  window.addEventListener("pageshow", event => { if (event.persisted) refresh(); });
  refresh();
})();
