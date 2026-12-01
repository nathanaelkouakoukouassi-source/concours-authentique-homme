/** Clé de session marquant l'animation d'ouverture comme déjà vue dans cet onglet. */
export const SPLASH_STORAGE_KEY = 'kliche-ouverture'

/**
 * Script à placer dans <head> : masque l'animation si elle a déjà été vue dans
 * cet onglet (rechargement, navigation). Exécuté avant le premier affichage.
 */
export const SPLASH_HEAD_SCRIPT = `try{var k='${SPLASH_STORAGE_KEY}';if(sessionStorage.getItem(k)){document.documentElement.dataset.splash='off'}else{sessionStorage.setItem(k,'1')}}catch(e){}`
