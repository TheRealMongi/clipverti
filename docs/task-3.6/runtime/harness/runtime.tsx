// Local verification entry: production components with intercepted synthetic services.
import {createRoot} from 'react-dom/client';
import {ThemeProvider} from '@/components/theme/ThemeProvider';
import {WorkspaceFrame} from '@/components/projects/WorkspaceFrame';
import {ProjectDetail} from '@/components/projects/ProjectDetail';
import {ProjectsList} from '@/components/projects/ProjectsList';
import {VideoUpload} from '@/components/uploads/VideoUpload';
import {StepIndicator} from '@/components/shared/StepIndicator';
import {t} from '@/lib/i18n';
import '@/app/globals.css';
import './font.css';
const path=location.pathname,id=path.split('/')[2],config={uploadOrigin:`https://${'1'.repeat(32)}.r2.cloudflarestorage.com`,bucket:'private-media',completeProjects:true};
createRoot(document.getElementById('root')!).render(<ThemeProvider><WorkspaceFrame active={path==='/new'?'new':'projects'}>{path==='/new'?<><StepIndicator current={1}/><div className="project-heading"><h1>{t('projectUploadTitle')}</h1><p>{t('projectUploadSubtitle')}</p></div><VideoUpload config={config}/></>:id?<ProjectDetail projectId={id} supportEmail="support@example.com"/>:<ProjectsList/>}</WorkspaceFrame></ThemeProvider>);
