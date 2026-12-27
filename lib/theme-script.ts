export const THEME_KEY = "theme";
/** Colour of the phone's status bar for each theme; the page background in globals.css. */
export const BAR = { dark: "#000000", light: "#efefef" };
/** Runs before first paint, so a light screen never flashes black. Dark is the default. */
export const THEME_SCRIPT = `try{if(localStorage.getItem("${THEME_KEY}")==="light"){document.documentElement.dataset.theme="light";document.querySelector('meta[name="theme-color"]').content="${BAR.light}"}}catch(e){}`;
