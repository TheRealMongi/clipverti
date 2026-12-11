// Local-only install/cache fixture, no account APIs or real OS installation.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { PwaProvider, usePwa } from "@/components/pwa/PwaProvider";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { ResponsiveShell } from "@/components/shell/ResponsiveShell";
import { ShellAccountControls } from "@/components/shell/ShellAccountControls";
import { Card, CardContent } from "@/components/ui/card";
import "@/app/globals.css";
import "./gallery.css";
function Fixture(){
 const pwa=usePwa();
 return <ResponsiveShell active="account" destinations={{new:"/",projects:"/",credits:"/",account:"/account"}} email="you@example.com" balance={{status:"unavailable"}} onSignOut={async()=>{}}>
  <div className="fixture-layout"><div><h1>Account settings</h1><p>Local PWA verification. No live account or upload service.</p></div><div className="fixture-stack"><Card><CardContent><h2>Your account</h2><p>Illustrative identity</p><ShellAccountControls/></CardContent></Card><InstallPrompt/></div></div>
  <output data-testid="pwa-state" className="fixture-status">{JSON.stringify(pwa)}</output>
 </ResponsiveShell>;
}
createRoot(document.getElementById("root")!).render(<StrictMode><ThemeProvider><PwaProvider><Fixture/></PwaProvider></ThemeProvider></StrictMode>);
