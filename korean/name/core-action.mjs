const page = "/korean/name/";

const waiting = new Set(["name_hangul_card_save","name_hangul_to_reserve","name_hangul_gift_quote","name_hangul_gift_sent","name_hangul_card_share"]);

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
