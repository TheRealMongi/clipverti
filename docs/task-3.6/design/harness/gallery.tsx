// Design-only supplemental packet. Synthetic account/source data, no service requests.
import {createRoot} from 'react-dom/client';
import {FileVideo,ArrowLeft,ArrowRight,Check,Clock3,CircleAlert} from 'lucide-react';
import {ThemeProvider} from '@/components/theme/ThemeProvider';
import {ResponsiveShell} from '@/components/shell/ResponsiveShell';
import {Card,CardContent} from '@/components/ui/card';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {Alert,AlertTitle,AlertDescription} from '@/components/ui/alert';
import {Progress} from '@/components/ui/progress';
import '../../../task-2.18/harness/gallery.css';
import '@/app/globals.css';
import './detail.css';

const states=['list','checking','checked','rejected','unconfirmed'] as const;
const query=new URLSearchParams(location.search),requested=query.get('screen');
const state=states.find(s=>s===requested)??'checked',theme=query.get('theme')==='dark'?'dark':'light';
const labels={list:'Projects',checking:'Checking your video',checked:'Video checked',rejected:'Choose another video',unconfirmed:'We couldn’t confirm the video check'};
const url=(screen:string)=>`/?screen=${screen}&theme=${theme}`;
function LinkAction({screen,children,quiet=false}:{screen:string;children:React.ReactNode;quiet?:boolean}){return <Button asChild variant={quiet?'outline':'default'}><a href={url(screen)}>{children}</a></Button>;}
function Source(){return <div className="source"><div className="file-icon"><FileVideo aria-hidden="true"/></div><div><strong>Creative journeys.mp4</strong><p>Original upload</p></div></div>;}
function ProjectList(){return <><div className="heading"><div><h1>Projects</h1><p>Your saved videos and clips.</p></div><LinkAction screen="checking">New project</LinkAction></div><div className="project-list">{(['checked','checking','rejected','unconfirmed'] as const).map((s,i)=><Card className="project" key={s}><CardContent><div className="file-icon"><FileVideo aria-hidden="true"/></div><div className="project-copy"><h2>{['Creative journeys','An honest conversation','The first short film','The interview'][i]}</h2><p>{s==='checked'?'32 min · Saved 12 Dec':'Saved 12 Dec'}</p><Badge variant="secondary">{s==='rejected'?'Video not accepted':s==='unconfirmed'?'Check needs attention':labels[s]}</Badge></div><LinkAction screen={s} quiet>Open project<ArrowRight aria-hidden="true"/></LinkAction></CardContent></Card>)}</div></>;}
function Detail(){const checking=state==='checking',checked=state==='checked',rejected=state==='rejected';return <>
  <div className="detail-back"><LinkAction screen="list" quiet><ArrowLeft aria-hidden="true"/>Back to projects</LinkAction></div>
  <div className="heading"><div><h1>Creative journeys</h1><p>A saved project in your account.</p></div></div>
  <div className="detail-grid"><Card className="detail-main"><CardContent><div className="detail-status"><span className="file-icon">{checking?<Clock3 aria-hidden="true"/>:checked?<Check aria-hidden="true"/>:<CircleAlert aria-hidden="true"/>}</span><Badge variant="secondary">{checked?'Video checked':checking?'Checking video':'Needs attention'}</Badge></div><h2>{labels[state]}</h2>
    {checking?<><p>Your upload is saved. You can leave this page and check back from Projects.</p><div className="detail-checking"><Progress value={null} aria-label="Checking your video"/></div></>:checked?<p>Your video passed the file checks. Processing has not started.</p>:<Alert role="alert"><AlertTitle>{rejected?'Video not accepted':'Please contact support'}</AlertTitle><AlertDescription>{rejected?'This video is longer than 90 minutes. Trim it or choose a shorter video.':'We couldn’t confirm the result of the check. Please contact support to continue with this upload. Processing has not started.'}</AlertDescription></Alert>}
    <Source/>
    <div className="detail-actions">{rejected?<LinkAction screen="checking">Upload another video</LinkAction>:state==='unconfirmed'?<Button asChild><a href="mailto:support@clipverti.com">Contact support</a></Button>:<LinkAction screen="list">Back to projects</LinkAction>}</div>
  </CardContent></Card><Card className="detail-summary"><CardContent><h2>Project details</h2><dl><dt>Saved</dt><dd>12 Dec 2026</dd><dt>Source size</dt><dd>248 MB</dd>{checked&&<><dt>Duration</dt><dd>32 min</dd></>}</dl><p>{checked?'You can open this same project from Projects on another device.':rejected?'Choose a new upload to start another project.':'The project will show the latest confirmed status when you return.'}</p></CardContent></Card></div>
</>;}
createRoot(document.getElementById('root')!).render(<ThemeProvider><ResponsiveShell active="projects" destinations={{new:url('checking'),projects:url('list'),credits:url('list'),account:url('list')}} email="creator@example.com" balance={{status:'unavailable'}} onSignOut={async()=>{location.href=url('list');}}><div className="design-label">Design review · synthetic data · no uploads, checks or processing</div>{state==='list'?<ProjectList/>:<Detail/>}<details className="review-index"><summary>Review saved-project states</summary><nav aria-label="Design states">{states.map(s=><a key={s} href={url(s)}>{labels[s]}</a>)}</nav><a href={`/?screen=${state}&theme=${theme==='light'?'dark':'light'}`}>View other theme</a></details></ResponsiveShell></ThemeProvider>);
