// Isolated source-component fixture; every request is intercepted by browser-check.cjs.
import { createRoot } from 'react-dom/client';
import { StrictMode } from 'react';
import { ResponsiveShell } from '@/components/shell/ResponsiveShell';
import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { VideoUpload } from '@/components/uploads/VideoUpload';
import { StepIndicator } from '@/components/shared/StepIndicator';
import { t } from '@/lib/i18n';
import '@/app/globals.css';
import './fixture.css';

const config = {uploadOrigin:`https://${'1'.repeat(32)}.r2.cloudflarestorage.com`,bucket:'synthetic-private-media'};
const unavailable = new URLSearchParams(location.search).get('disabled') === '1';
createRoot(document.getElementById('root')!).render(<StrictMode><ThemeProvider><ResponsiveShell active="new" destinations={{new:'/',projects:'/projects',credits:'/credits',account:'/account'}} email="fixture@example.com" balance={{status:'unavailable'}} onSignOut={async()=>{throw Error('Fixture has no sign-out');}} actions={<span>{t('dropzoneNext')}</span>}><div className="upload-fixture-heading"><h1>{t('shellNewProject')}</h1><StepIndicator current={1}/></div><div className="upload-fixture-source"><VideoUpload config={unavailable?null:config}/></div></ResponsiveShell></ThemeProvider></StrictMode>);
