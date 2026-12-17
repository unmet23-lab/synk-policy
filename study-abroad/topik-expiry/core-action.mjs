const page = "/study-abroad/topik-expiry/";

const waiting = new Set(["topik_expiry_calendar","topik_expiry_result","topik_expiry_reserve"]);

export async function sendCoreAction(action) {
  if (!waiting.delete(action)) return;
  try {
    if (document.prerendering) return;
    const { FORM, counting, pageOf } = await import("/assets/v10/visit-count.js?v=37cff7e301e4");
    if (pageOf(location.href) !== page) return;
    if (!counting(window, document)) return;
    await fetch(FORM.action, {
      method: "POST",
      mode: "no-cors",
      keepalive: true,
      credentials: "omit",
      referrerPolicy: "no-referrer",
      body: new URLSearchParams({
        [FORM.record]: JSON.stringify({ 판: 'action-v1', 쪽: page, 행동: action }),
      }),
    });
  } catch {}
}
