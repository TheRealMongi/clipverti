import {createRoot} from 'react-dom/client';
import {useState} from 'react';
import {Captions,PanelsTopLeft,Bold,Italic} from 'lucide-react';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {z} from 'zod';
import {toast} from 'sonner';
import {ThemeProvider,useAppearance} from '@/components/theme/ThemeProvider';
import {ThemeToggle} from '@/components/theme/ThemeToggle';
import {StepIndicator} from '@/components/shared/StepIndicator';
import {CheckboxCard} from '@/components/shared/CheckboxCard';
import {DropzoneShell} from '@/components/shared/DropzoneShell';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Checkbox} from '@/components/ui/checkbox';
import {Switch} from '@/components/ui/switch';
import {Badge} from '@/components/ui/badge';
import {Card,CardContent,CardHeader,CardTitle,CardDescription} from '@/components/ui/card';
import {Dialog,DialogTrigger,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter,DialogClose} from '@/components/ui/dialog';
import {AlertDialog,AlertDialogTrigger,AlertDialogContent,AlertDialogHeader,AlertDialogTitle,AlertDialogDescription,AlertDialogFooter,AlertDialogCancel,AlertDialogAction} from '@/components/ui/alert-dialog';
import {Drawer,DrawerTrigger,DrawerContent,DrawerHeader,DrawerTitle,DrawerDescription,DrawerFooter,DrawerClose} from '@/components/ui/drawer';
import {Sheet,SheetTrigger,SheetContent,SheetHeader,SheetTitle,SheetDescription,SheetClose} from '@/components/ui/sheet';
import {Avatar,AvatarFallback} from '@/components/ui/avatar';
import {RadioGroup,RadioGroupItem} from '@/components/ui/radio-group';
import {ToggleGroup,ToggleGroupItem} from '@/components/ui/toggle-group';
import {Toggle} from '@/components/ui/toggle';
import {Slider} from '@/components/ui/slider';
import {Select,SelectTrigger,SelectValue,SelectContent,SelectItem} from '@/components/ui/select';
import {Form,FormField,FormItem,FormLabel,FormControl,FormDescription,FormMessage} from '@/components/ui/form';
import {InputOTP,InputOTPGroup,InputOTPSlot} from '@/components/ui/input-otp';
import {Progress} from '@/components/ui/progress';
import {Carousel,CarouselContent,CarouselItem,CarouselPrevious,CarouselNext} from '@/components/ui/carousel';
import {ResizablePanelGroup,ResizablePanel,ResizableHandle} from '@/components/ui/resizable';
import {Toaster} from '@/components/ui/sonner';
import {Alert,AlertTitle,AlertDescription} from '@/components/ui/alert';
import {Skeleton} from '@/components/ui/skeleton';
import {TooltipProvider,Tooltip,TooltipTrigger,TooltipContent} from '@/components/ui/tooltip';
import {ScrollArea} from '@/components/ui/scroll-area';
import {Table,TableHeader,TableRow,TableHead,TableBody,TableCell,TableCaption} from '@/components/ui/table';
import {Separator} from '@/components/ui/separator';
import '@/app/globals.css';
import './gallery.css';

const schema=z.object({title:z.string().min(3,'Enter at least three characters.')});
function Gallery(){
 const {choice,resolved}=useAppearance();const [checked,setChecked]=useState(true),[disabled,setDisabled]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false),[files,setFiles]=useState<string[]>([]),[saved,setSaved]=useState(false);
 const form=useForm({resolver:zodResolver(schema),defaultValues:{title:''}});
 return <div className="verification-page"><header className="login-header"><h1>Shared components</h1><ThemeToggle/></header><main className="verification-grid">
 <section className="verification-wide"><p>Local verification only — no sign-in, upload, processing or account deletion.</p><output data-testid="appearance">{choice}:{resolved}</output><StepIndicator current={2}/></section>
 <section className="verification-wide verification-custom"><DropzoneShell onFiles={f=>setFiles(f.map(x=>x.name))} disabled={disabled} busy={busy} {...(error?{error:'Choose another video and try again.'}:{})}/><div className="verification-stack"><CheckboxCard label="Selected option" description="A short description makes the choice easy to understand." icon={<Captions/>} checked={checked} onCheckedChange={setChecked}/><CheckboxCard label="Disabled option" description="Disabled cards cannot change." icon={<PanelsTopLeft/>} checked={false} disabled onCheckedChange={()=>{throw Error('Disabled card changed');}}/><Label><Checkbox checked={disabled} onCheckedChange={v=>setDisabled(v===true)}/>Disable picker</Label><Label><Checkbox checked={busy} onCheckedChange={v=>setBusy(v===true)}/>Busy picker</Label><Label><Checkbox checked={error} onCheckedChange={v=>setError(v===true)}/>Show picker error</Label><output data-testid="files">{files.join(',')}</output></div></section>
 <Card><CardHeader><CardTitle>Buttons and badges</CardTitle><CardDescription>Enabled, disabled, hover and focus states.</CardDescription></CardHeader><CardContent className="verification-stack"><div className="verification-row"><Button>Primary</Button><Button variant="outline">Outline</Button><Button variant="secondary">Secondary</Button><Button variant="ghost">Ghost</Button><Button variant="destructive">Destructive</Button><Button variant="link">Link</Button><Button disabled>Disabled</Button></div><div className="verification-row"><Badge>Badge</Badge><Badge variant="secondary">Neutral</Badge><Badge variant="destructive">Warning</Badge></div><Alert><AlertTitle>Notice</AlertTitle><AlertDescription>Clear readable information.</AlertDescription></Alert><Skeleton className="h-6 w-full"/><Avatar><AvatarFallback>CV</AvatarFallback></Avatar></CardContent></Card>
 <Card><CardHeader><CardTitle>Inputs and selection</CardTitle></CardHeader><CardContent className="verification-stack"><Label htmlFor="plain-input">Text input</Label><Input id="plain-input" placeholder="Enter text"/><Label htmlFor="switch"><Switch id="switch"/>Switch setting</Label><Label htmlFor="single-check"><Checkbox id="single-check"/>Checkbox setting</Label><RadioGroup defaultValue="one" aria-label="Radio options"><Label><RadioGroupItem value="one"/>First radio</Label><Label><RadioGroupItem value="two"/>Second radio</Label></RadioGroup><Select defaultValue="one"><SelectTrigger aria-label="Select option"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="one">First option</SelectItem><SelectItem value="two">Second option</SelectItem></SelectContent></Select><ToggleGroup type="multiple" aria-label="Formatting"><ToggleGroupItem value="bold" aria-label="Bold"><Bold/></ToggleGroupItem><ToggleGroupItem value="italic" aria-label="Italic"><Italic/></ToggleGroupItem></ToggleGroup><Toggle aria-label="Standalone toggle">Toggle</Toggle><Slider aria-label="Clip length" defaultValue={[40]} max={90} min={20}/><InputOTP maxLength={6} aria-label="Verification code"><InputOTPGroup>{Array.from({length:6},(_,i)=><InputOTPSlot key={i} index={i}/>)}</InputOTPGroup></InputOTP><Progress value={45} aria-label="Finding moments"/><p>Finding the best moments…</p></CardContent></Card>
 <Card><CardHeader><CardTitle>Dialogs and menus</CardTitle></CardHeader><CardContent className="verification-stack"><Dialog><DialogTrigger asChild><Button>Open dialog</Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>Dialog example</DialogTitle><DialogDescription>Keyboard focus stays in this panel.</DialogDescription></DialogHeader><Label htmlFor="dialog-field">Dialog field</Label><Input id="dialog-field"/><DialogFooter><DialogClose asChild><Button variant="outline">Cancel dialog</Button></DialogClose><DialogClose asChild><Button>Done dialog</Button></DialogClose></DialogFooter></DialogContent></Dialog>
 <AlertDialog><AlertDialogTrigger asChild><Button>Open alert dialog</Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Confirmation example</AlertDialogTitle><AlertDialogDescription>Verification example only. Nothing will be deleted.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel confirmation</AlertDialogCancel><AlertDialogAction>Confirm example</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
 <Drawer autoFocus><DrawerTrigger asChild><Button>Open drawer</Button></DrawerTrigger><DrawerContent><DrawerHeader><DrawerTitle>Drawer example</DrawerTitle><DrawerDescription>Swipe or use the close button.</DrawerDescription></DrawerHeader><div className="verification-padding"><Label htmlFor="drawer-field">Drawer field</Label><Input id="drawer-field"/></div><DrawerFooter><DrawerClose asChild><Button>Close drawer</Button></DrawerClose></DrawerFooter></DrawerContent></Drawer>
 <Sheet><SheetTrigger asChild><Button>Open sheet</Button></SheetTrigger><SheetContent><SheetHeader><SheetTitle>Sheet example</SheetTitle><SheetDescription>Side panel with keyboard support.</SheetDescription></SheetHeader><SheetClose asChild><Button>Close sheet</Button></SheetClose></SheetContent></Sheet>
 <Tooltip><TooltipTrigger asChild><Button variant="outline">Show tooltip</Button></TooltipTrigger><TooltipContent>Helpful detail</TooltipContent></Tooltip><Button onClick={()=>toast.success('Example saved')}>Show toast</Button><Toaster theme={resolved} duration={1500}/></CardContent></Card>
 <Card><CardHeader><CardTitle>Schema form</CardTitle></CardHeader><CardContent><Form {...form}><form onSubmit={form.handleSubmit(()=>setSaved(true))} className="verification-stack"><FormField control={form.control} name="title" render={({field})=><FormItem><FormLabel>Example title</FormLabel><FormControl><Input {...field}/></FormControl><FormDescription>Use three or more characters.</FormDescription><FormMessage/></FormItem>}/><Button type="submit">Save example</Button>{saved&&<p role="status">Example validated</p>}</form></Form></CardContent></Card>
 <Card><CardHeader><CardTitle>Carousel and resizable panels</CardTitle></CardHeader><CardContent className="verification-stack"><Carousel className="verification-carousel"><CarouselContent>{[1,2,3].map(x=><CarouselItem key={x}><div className="verification-slide">Slide {x}</div></CarouselItem>)}</CarouselContent><CarouselPrevious/><CarouselNext/></Carousel><ResizablePanelGroup orientation="horizontal" className="verification-resizable"><ResizablePanel defaultSize="50%">Panel one</ResizablePanel><ResizableHandle withHandle/><ResizablePanel defaultSize="50%">Panel two</ResizablePanel></ResizablePanelGroup></CardContent></Card>
 <Card><CardHeader><CardTitle>Scroll area and table</CardTitle></CardHeader><CardContent className="verification-stack"><ScrollArea className="verification-scroll" tabIndex={0} aria-label="Example long list">{Array.from({length:12},(_,i)=><p key={i}>Example row {i+1}</p>)}</ScrollArea><Separator/><Table><TableCaption>Example table</TableCaption><TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Status</TableHead></TableRow></TableHeader><TableBody><TableRow><TableCell>Sample</TableCell><TableCell>Ready</TableCell></TableRow></TableBody></Table></CardContent></Card>
 </main></div>;
}
createRoot(document.getElementById('root')!).render(<ThemeProvider><TooltipProvider><Gallery/></TooltipProvider></ThemeProvider>);
