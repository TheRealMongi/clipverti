// Local verification fixture only: no API, identity, credit or upload service.
import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { FileVideo, WandSparkles } from "lucide-react";
import { ResponsiveShell } from "@/components/shell/ResponsiveShell";
import { ShellAccountControls } from "@/components/shell/ShellAccountControls";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { StepIndicator } from "@/components/shared/StepIndicator";
import { DropzoneShell } from "@/components/shared/DropzoneShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CheckboxCard } from "@/components/shared/CheckboxCard";
import { Card, CardContent } from "@/components/ui/card";
import type { CreditBalance, ShellDestinations, ShellPage } from "@/lib/shell";
import "@/app/globals.css";
import "./gallery.css";
const destinations: ShellDestinations = { new: "/?view=new", projects: "/?view=projects", credits: "/?view=credits", account: "/?view=account" };
function Gallery() {
  const q = new URLSearchParams(location.search);
  const active: ShellPage = ["new","projects","credits","account"].includes(q.get("view") ?? "") ? q.get("view") as ShellPage : "new";
  const [balance, setBalance] = useState<CreditBalance>({status:"ready", credits:60});
  const [actions, setActions] = useState(active === "new"), [tall, setTall] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const [checked, setChecked] = useState(false), [enabled, setEnabled] = useState(false);
  const calls = useRef(0);
  useEffect(() => {
    const configure = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if(detail.balance) setBalance(detail.balance);
      if(typeof detail.actions === "boolean")setActions(detail.actions);
      if(typeof detail.tall === "boolean")setTall(detail.tall);
    };
    window.addEventListener("fixture-configure",configure);
    document.documentElement.dataset.fixtureReady="true";
    return()=>window.removeEventListener("fixture-configure",configure);
  },[]);
  async function signOut() {
    document.documentElement.dataset.signoutCalls=String(++calls.current);
    const success = await new Promise<boolean>(resolve => {
      window.addEventListener("fixture-settle-signout", event => resolve(Boolean((event as CustomEvent).detail)), {once:true});
    });
    if(!success)throw new Error("local fixture failure");
    setSignedOut(true);
  }
  if(signedOut) return <p role="status">Signed out (local fixture)</p>;
  return <ResponsiveShell active={active} destinations={destinations} email={q.get("long-email") ? "long.account.identity.for.viewport.checks@example.com" : "you@example.com"} balance={balance} onSignOut={signOut}
    actions={actions ? <><div className="fixture-action-summary"><span className="fixture-action-icon"><FileVideo aria-hidden="true"/></span><div><strong>Choose a video to continue</strong><small>Your project actions stay within reach.</small>{tall&&<p className="fixture-tall">A taller local action-slot fixture verifies that the final content control can scroll above actions of variable height.</p>}</div></div><Button disabled><WandSparkles aria-hidden="true"/>Generate clips</Button></> : undefined}>
    <div className="fixture-heading"><h1>{active === "account" ? "Account settings" : active === "new" ? "Create your next clip" : active === "projects" ? "Projects" : "Credits"}</h1><p>{active === "new" ? "Start with a video. We’ll help you find the moments that matter." : "Local shell verification with illustrative content."}</p></div>
    {active === "new" ? <><StepIndicator current={1}/><DropzoneShell onFiles={()=>{}}/><p className="fixture-note">Local layout fixture only. File selection stays on this device; no upload or processing service is connected.</p></> : active === "account" ? <Card className="fixture-account"><CardContent><h2>Your account</h2><p>you@example.com</p><ShellAccountControls/><p className="fixture-note">Local layout fixture only. Existing account deletion is unchanged.</p></CardContent></Card> : <Card><CardContent>Illustrative destination for navigation verification. No billing or project service is connected.</CardContent></Card>}
    <div className="fixture-field"><Label htmlFor="fixture-title">Local draft title</Label><Input id="fixture-title" placeholder="Type to verify keyboard clearance"/><p>This field checks that resizing the shell preserves one content instance.</p></div>
    <div className="fixture-field"><CheckboxCard label="Local checkbox" description="Keyboard-only fixture; no rights confirmation is recorded." checked={checked} onCheckedChange={setChecked}/><Label htmlFor="fixture-switch">Local switch</Label><Switch id="fixture-switch" checked={enabled} onCheckedChange={setEnabled}/></div>
    <div className="fixture-spacer" aria-hidden="true"/>
    <Button className="fixture-last" variant="outline">Last content control</Button>
  </ResponsiveShell>;
}
createRoot(document.getElementById("root")!).render(<StrictMode><ThemeProvider><Gallery/></ThemeProvider></StrictMode>);
