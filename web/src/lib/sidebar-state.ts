/**
 * The app sidebar's collapsed/expanded choice. It is drawn from an attribute on <html>
 * (`data-sidebar="collapsed"`), which SIDEBAR_SCRIPT sets before the first paint, so a
 * collapsed sidebar never flashes open on load. Plain module: the root layout imports it.
 */
export const SIDEBAR_KEY = "fulfil.sidebar";

export const SIDEBAR_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(SIDEBAR_KEY)})==="collapsed")document.documentElement.dataset.sidebar="collapsed"}catch(e){}`;
