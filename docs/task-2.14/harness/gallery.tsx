// Local copy verification only; no services or user data.
import { createRoot } from 'react-dom/client';
import { toast } from 'sonner';
import { CreditChip } from '@/components/shell/CreditChip';
import { Toaster } from '@/components/ui/sonner';
import { Carousel, CarouselContent, CarouselItem } from '@/components/ui/carousel';
import { t } from '@/lib/i18n';
import '@/app/globals.css';
const q = new URLSearchParams(location.search);
const override = q.has('override');
const theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
createRoot(document.getElementById('root')!).render(<main data-ready style={{padding:24,display:'grid',gap:16}}>
  {[0,1,1234].map(credits=><CreditChip key={credits} balance={{status:'ready',credits}}/>)}
  <Carousel><CarouselContent><CarouselItem>{t('uiCarousel')}</CarouselItem></CarouselContent></Carousel>
  <Toaster theme={theme} closeButton duration={Infinity} {...(override ? {containerAriaLabel:t('shellYourAccount'),toastOptions:{closeButtonAriaLabel:t('uiClose'),className:'fixture-override'}} : {})}/>
</main>);
setTimeout(()=>toast(t('serviceUnavailable')),500);
