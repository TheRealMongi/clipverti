import {applyTheme,THEME_STORAGE_KEY,readTheme} from '../../../../apps/web/src/lib/theme';
const requested=new URLSearchParams(location.search).get('theme');
if(requested==='dark'||requested==='light')localStorage.setItem(THEME_STORAGE_KEY,requested);
applyTheme(readTheme());
void import('./runtime');
