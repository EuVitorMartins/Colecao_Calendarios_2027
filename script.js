/* Coleção Calendários 2027 · Integração Wiapy
   A URL de pagamento é gerenciada pela Wiapy via initWiapyUpsell.
   O downsell fica em iframe srcdoc isolado para evitar ID duplicado
   (o SDK exige id="wiapy_upsell" para ambas as ofertas).
*/
const CONFIG = {
  UPSELL_URL: "https://pay.wiapy.com/checkout/6b0ee6cea3f9e70cf1147abc",
  DOWNSELL_URL: "https://pay.wiapy.com/checkout/6b0ee949a3f9e70cf115b306",
  // A Wiapy forneceu /login como recusa. Troque se você tiver um destino
  // para o cliente finalizar/abrir a compra já realizada.
  RECUSA_FINAL_URL: "https://wiapy.com/login",
  EXIT_INTENT_DESKTOP: true,
  EXIT_INTENT_DELAY_MS: 7000
};
const BUTTON_STYLE = {
  backgroundColor: "#00d769",
  hoverBackgroundColor: "#00b85a",
  fontSize: "17px",
  borderRadius: "10px"
};

const popup = document.getElementById('downsellPopup');
const dialog = popup.querySelector('.popup-panel');
const closeButton = document.getElementById('closeDownsell');
const frame = document.getElementById('downsellFrame');
let popupShown = false;
let popupVisible = false;
let leavingForOffer = false;
let iframeReady = false;
let previousFocus = null;
const startedAt = Date.now();

function initUpsell() {
  const status = document.getElementById('upsellStatus');
  if (typeof window.initWiapyUpsell !== 'function') {
    if (status) status.textContent = 'Não foi possível carregar a Wiapy. Atualize a página e tente novamente.';
    return;
  }
  try {
    window.initWiapyUpsell({
      linkUrl: CONFIG.UPSELL_URL,
      linkText: 'SIM, EU ACEITO ESSA OFERTA',
      styles: BUTTON_STYLE,
      refusalLinkUrl: CONFIG.RECUSA_FINAL_URL,
      refusalLinkText: 'Recusar esta oferta',
      refusalLinkColor: '#000000'
    });
    if (status) status.textContent = 'Pagamento processado pela Wiapy.';
  } catch (error) {
    console.error('Erro ao inicializar botão Wiapy de upsell:', error);
    if (status) status.textContent = 'Erro ao carregar botão Wiapy. Atualize a página.';
  }
}

function initDownsellFrame() {
  if (iframeReady) return;
  iframeReady = true;
  const url = JSON.stringify(CONFIG.DOWNSELL_URL);
  const refusal = JSON.stringify(CONFIG.RECUSA_FINAL_URL);
  const styles = JSON.stringify(BUTTON_STYLE);
  // Um segundo documento com o ID oficial da Wiapy, sem colisões.
  frame.srcdoc = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
    html,body{margin:0;padding:0;background:transparent;font-family:Arial,sans-serif;text-align:center;overflow:hidden}
    #wiapy_upsell{width:100%;max-width:490px;margin:0 auto}
    #wiapy_upsell a[href="https://wiapy.com/login"],#wiapy_upsell a[href^="https://wiapy.com/login?"]{display:none!important}
    .status{font-size:12px;color:#80506b;margin:12px 0}
  </style><script src="https://wiapy.com/sell/1.0.0/sell.min.js"></scr`+`ipt></head><body>
    <div id="wiapy_upsell"></div><div class="status" id="status">Carregando oferta especial…</div>
    <script>
      window.addEventListener('click',function(e){
        var a=e.target.closest('a');
        if(a && a.href && a.href.indexOf('wiapy.com/login')>=0){e.preventDefault();window.parent.postMessage({type:'calendar-downsell-refusal'}, '*');}
      },true);
      try {
        if(typeof initWiapyUpsell !== 'function') throw Error('SDK indisponível');
        initWiapyUpsell({linkUrl:${url},linkText:'SIM, EU ACEITO ESSA OFERTA',styles:${styles},refusalLinkUrl:${refusal},refusalLinkText:'Recusar esta oferta',refusalLinkColor:'#000000'});
        document.getElementById('status').textContent='Pagamento pela Wiapy';
      } catch(err){document.getElementById('status').textContent='Erro ao carregar o botão. Atualize a página.';}
    </scr`+`ipt></body></html>`;
}

function showDownsell() {
  if (popupShown || leavingForOffer) return;
  popupShown = true;
  popupVisible = true;
  previousFocus = document.activeElement;
  popup.hidden = false;
  document.body.classList.add('popup-open');
  initDownsellFrame();
  dialog.focus();
}
function closeDownsell() {
  if (!popupVisible) return;
  popupVisible = false;
  popup.hidden = true;
  document.body.classList.remove('popup-open');
  if (previousFocus?.focus) previousFocus.focus();
}
function finish() {
  leavingForOffer = true;
  window.location.assign(CONFIG.RECUSA_FINAL_URL);
}

// Botão próprio "Não, obrigado" da página.
document.querySelectorAll('[data-open-downsell]').forEach(el =>
  el.addEventListener('click', showDownsell)
);
document.querySelectorAll('[data-finish]').forEach(el =>
  el.addEventListener('click', finish)
);
closeButton.addEventListener('click', closeDownsell);
popup.addEventListener('click', event => {if (event.target === popup) closeDownsell();});
document.addEventListener('keydown', event => {
  if (!popupVisible) return;
  if (event.key === 'Escape') {closeDownsell(); return;}
  if (event.key === 'Tab') {
    const focusable = Array.from(dialog.querySelectorAll('button, a[href], iframe'));
    const first = focusable[0], last = focusable[focusable.length-1];
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {event.preventDefault();last.focus();}
    else if (!event.shiftKey && document.activeElement === last) {event.preventDefault();first.focus();}
  }
});

// Segurança: se o link de recusa oficial da Wiapy for renderizado,
// intercepta para abrir o downsell, em vez de mandar ao login.
document.addEventListener('click', function(event){
  if (popupVisible) return;
  const a = event.target.closest?.('#wiapy_upsell a[href]');
  if (a && a.href.includes('wiapy.com/login')) {
    event.preventDefault(); event.stopPropagation(); showDownsell();
  }
}, true);

// Voltar: uma única oportunidade, sem bloquear as demais saídas.
try {
  history.replaceState({calendarBase:true}, '', location.href);
  history.pushState({calendarExitGuard:true}, '', location.href);
} catch (_error) {}
window.addEventListener('popstate', () => {
  if (!popupShown && !leavingForOffer) showDownsell();
  else if (popupVisible) closeDownsell();
});

// Mouse sai pelo topo; o fechamento da aba não pode ser interceptado de modo confiável.
document.addEventListener('mouseout', event => {
  if (!CONFIG.EXIT_INTENT_DESKTOP || popupShown || leavingForOffer) return;
  if (Date.now() - startedAt < CONFIG.EXIT_INTENT_DELAY_MS) return;
  if (event.clientY <= 5 && !event.relatedTarget &&
      window.matchMedia?.('(pointer:fine)').matches) showDownsell();
});

// A recusa do iframe isolado é processada no documento principal.
window.addEventListener('message', event => {
  if (event.source !== frame.contentWindow) return;
  if (event.data?.type === 'calendar-downsell-refusal') finish();
});
window.addEventListener('load', initUpsell);
