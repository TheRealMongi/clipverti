// Production components; all customer service responses intercepted in browser verification.
import {createRoot} from 'react-dom/client';
import {ThemeProvider} from '@/components/theme/ThemeProvider';
import {WorkspaceFrame} from '@/components/projects/WorkspaceFrame';
import {ProjectDetail} from '@/components/projects/ProjectDetail';
import {ProjectPlatforms} from '@/components/projects/ProjectPlatforms';
import '@/app/globals.css';
import './font.css';
const platformStep=location.pathname.endsWith("/platforms");
const id=location.pathname.split('/')[2]||'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
createRoot(document.getElementById('root')!).render(<ThemeProvider><WorkspaceFrame active="new" {...(platformStep?{creditProjectId:id}:{})}>{location.pathname.endsWith('/platforms')?<ProjectPlatforms projectId={id}/>:<ProjectDetail projectId={id} supportEmail="support@example.com"/>}</WorkspaceFrame></ThemeProvider>);
