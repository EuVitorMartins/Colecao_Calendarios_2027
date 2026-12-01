/* Integração Wiapy — Upsell R$14,90 + Downsell R$7,45.
   IMPORTANTE: os dois botões oficiais exigem id="wiapy_upsell".
   Quando o popup abre, o id é transferido da seção principal para ele.
   Sem iframe: o checkout navega/renderiza no documento principal.
*/
const CONFIG = {
  UPSELL_URL: 'https://pay.wiapy.com/checkout/6b0ee6cea3f9e70cf1147abc',
  DOWNSELL_URL: 'https://pay.wiapy.com/checkout/6b0ee949a3f9e70cf115b306',
  // ATENÇÃO: login da Wiapy não é página de conclusão do comprador.
  // Substitua pelo endereço correto de finalização do seu funil.
  RECUSA_FINAL_URL: 'https://wiapy.com/login',
  EXIT_INTENT_DESKTOP: true,
  EXIT_INTENT_DELAY_MS: 7000
};
const BUTTON_STYLE = {
  backgroundColor:'#00d769',hoverBackgroundColor:'#00b85a',fontSize:'17px',borderRadius:'10px'
};
const popup = document.getElementById('downsellPopup');
const dialog = popup.querySelector('.popup-panel');
const statusUpsell = document.getElementById('upsellStatus');
const statusDownsell = document.getElementById('downsellStatus');
const fallback = document.getElementById('downsellFallback');
const upsellMount = document.getElementById('wiapy_upsell');
const downsellMount = document.getElementById('downsellWiapyMount');
let shown = false;
let visible = false;
let leaving = false;
let lastFocus = null;
const startTime = Date.now();

function wiapyOptions(url) {
  return {
    linkUrl:url,
    linkText:'SIM, EU ACEITO ESSA OFERTA',
    styles:BUTTON_STYLE,
    refusalLinkUrl:CONFIG.RECUSA_FINAL_URL,
    refusalLinkText:'Recusar esta oferta',
    refusalLinkColor:'#000000'
  };
}
function initUpsell() {
  if(typeof window.initWiapyUpsell!=='function') {
    statusUpsell.textContent='O botão da Wiapy não carregou. Recarregue a página.';
    return;
  }
  try {
    window.initWiapyUpsell(wiapyOptions(CONFIG.UPSELL_URL));
    statusUpsell.hidden = true;
  } catch(err) {
    console.error('Wiapy upsell:',err);
    statusUpsell.textContent='Não foi possível carregar o botão. Recarregue a página.';
  }
}
function initDownsell() {
  // Remove id da instância anterior, para evitar duplicação.
  upsellMount.id='wiapy_upsell_original';
  // Remove qualquer elemento que o SDK porventura tenha criado para a oferta principal.
  downsellMount.id='wiapy_upsell';
  fallback.href=CONFIG.DOWNSELL_URL;
  if(typeof window.initWiapyUpsell!=='function') {
    statusDownsell.textContent='Se o botão não aparecer, use o link de pagamento abaixo.';
    fallback.hidden=false;
    return;
  }
  try {
    window.initWiapyUpsell(wiapyOptions(CONFIG.DOWNSELL_URL));
    statusDownsell.hidden=true;
    // Fallback para casos em que o SDK não renderizar um elemento clicável.
    setTimeout(()=>{
      if(!downsellMount.querySelector('a,button,[role="button"],input[type="submit"]')){
        statusDownsell.hidden=false;
        statusDownsell.textContent='O botão automático não apareceu. Use o link abaixo.';
        fallback.hidden=false;
      }
    },3000);
  } catch(err) {
    console.error('Wiapy downsell:',err);
    statusDownsell.hidden=false;
    statusDownsell.textContent='Use o link de pagamento abaixo.';
    fallback.hidden=false;
  }
}
function showDownsell() {
  if(shown||leaving) return;
  shown=true;
  visible=true;
  lastFocus=document.activeElement;
  popup.hidden=false;
  document.body.classList.add('popup-open');
  initDownsell();
  dialog.focus();
}
function closeDownsell() {
  if(!visible) return;
  visible=false;
  popup.hidden=true;
  document.body.classList.remove('popup-open');
  if(lastFocus&&typeof lastFocus.focus==='function') lastFocus.focus();
}
function finish() {
  leaving=true;
  window.location.assign(CONFIG.RECUSA_FINAL_URL);
}
document.querySelectorAll('[data-open-downsell]').forEach(el=>el.addEventListener('click',showDownsell));
document.querySelectorAll('[data-finish]').forEach(el=>el.addEventListener('click',finish));
document.getElementById('closeDownsell').addEventListener('click',closeDownsell);
popup.addEventListener('click',e=>{if(e.target===popup) closeDownsell();});
document.addEventListener('keydown',e=>{
  if(visible&&e.key==='Escape') closeDownsell();
});
// Intercepta apenas a recusa do botão oficial, não o botão de aceitar.
document.addEventListener('click',e=>{
  const link=e.target.closest?.('a[href]');
  if(!link||!link.href.includes('wiapy.com/login')) return;
  if(!shown) {e.preventDefault();e.stopImmediatePropagation();showDownsell();}
},true);
// Uma tentativa de voltar mostra downsell; saídas posteriores não são bloqueadas.
try {
  history.replaceState({...history.state,calendarBase:true},'',location.href);
  history.pushState({calendarExitGuard:true},'',location.href);
} catch(err) { console.warn('Histórico indisponível',err); }
window.addEventListener('popstate',()=>{
  if(!shown&&!leaving) showDownsell();
  else if(visible) closeDownsell();
});
document.addEventListener('mouseout',e=>{
  if(!CONFIG.EXIT_INTENT_DESKTOP||shown||leaving) return;
  if(Date.now()-startTime<CONFIG.EXIT_INTENT_DELAY_MS) return;
  if(e.clientY<=5&&!e.relatedTarget&&window.matchMedia?.('(pointer:fine)').matches) showDownsell();
});
window.addEventListener('load',initUpsell);
