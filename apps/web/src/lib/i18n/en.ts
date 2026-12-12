export const EN_LANGUAGE = "en";
export const EN_LOCALE = "en-US";

export const en = {
  accountRetryRequest: "Try again",
  accountSettings: "Account settings",
  accountTitle: "Your account",
  accountSubtitle: "Manage your sign-in and data.",
  accountBack: "Back to your account",
  accountDelete: "Delete account",
  accountDeleteTitle: "Delete your account?",
  accountDeleteDescription:
    "Your projects, videos, clips and remaining credits will be permanently deleted. This cannot be undone.",
  accountRetention:
    "Upload-rights confirmations are kept separately while we finalise our retention policy.",
  accountTypeConfirm: "Type DELETE to confirm",
  accountConfirmPlaceholder: "DELETE",
  accountCancel: "Cancel",
  accountDeleting: "Deleting your account…",
  accountDeletingDetail:
    "You can leave this page. We will continue removing your account and media.",
  accountRetry: "Continue deletion",
  accountRetryDetail:
    "Deletion is not finished yet. You can try again, or we will continue in the background.",
  accountDeleted: "Your account has been deleted.",
  accountDeletedDetail:
    "Your account and media have been removed. Upload-rights confirmations are kept separately.",
  accountSignIn: "Go to sign-in",
  accountLoading: "Loading your account…",
  accountSignInRequired: "Sign in to manage your account.",
  accountUnavailable:
    "We could not finish this account request. Please try again shortly.",
  accountConfirmInvalid: "Type DELETE exactly to confirm account deletion.",
  accountInProgress: "Account deletion is already in progress.",
  authRequired: "Please sign in to continue.",
  resourceMissing: "That item is unavailable.",
  accessDenied: "You cannot access that item from this request.",
  googleContinue: "Continue with Google",
  googleConnect: "Connect Google account",
  googleConnected: "Google account connected.",
  googleOpening: "Opening Google…",
  googleOrEmail: "or use email",
  googleFailed:
    "Google sign-in could not be completed. Please try again or use email.",
  googleCancelled:
    "Google sign-in was cancelled. You can try again or use email.",
  googleLinkRequired: "Sign in by email first to connect your Google account.",
  googleUnavailable:
    "Google sign-in is unavailable right now. Please try again or use email.",
  pwaInstallTitle: "Install Clipverti",
  pwaIosTitle: "Add Clipverti to your Home Screen",
  pwaInstallCopy:
    "Open Clipverti in its own window, straight from your device.",
  pwaIosCopy:
    "Open Clipverti from your Home Screen, alongside your other apps.",
  pwaInstall: "Install",
  pwaOpening: "Opening installer…",
  pwaHow: "How to install",
  pwaShowHow: "Show me how",
  pwaShowInstructions: "Show instructions",
  pwaOptional: "You can keep using Clipverti in your browser.",
  pwaError:
    "We couldn’t open installation. You can try your browser’s menu instead.",
  pwaWorkerUnavailable:
    "Installation may be unavailable in this browser. You can keep using Clipverti here.",
  pwaGuideIos: "Add to your Home Screen",
  pwaGuideGeneral: "Install from your browser",
  pwaGuideIosIntro: "A few quick steps in Safari.",
  pwaGuideGeneralIntro: "Your browser decides which options are available.",
  pwaSafari: "Open Clipverti in Safari.",
  pwaSafariDetail: "If you’re in another browser, open this page in Safari.",
  pwaShare: "Tap Share.",
  pwaShareDetail: "If it’s hidden, open More first.",
  pwaAddHome: "Choose Add to Home Screen.",
  pwaAddHomeDetail: "You may need to scroll through the options.",
  pwaAdd: "Tap Add.",
  pwaAddDetail: "If Open as Web App is shown, leave it on.",
  pwaMenu: "Open your browser’s menu.",
  pwaMenuDetail: "Look near the address bar or in the main menu.",
  pwaFind: "Look for an install option.",
  pwaFindDetail: "It may say Install app or Add to Home Screen.",
  pwaFollow: "Follow the browser’s instructions.",
  pwaFollowDetail: "The final installation prompt belongs to your browser.",
  pwaManualNote:
    "Can’t find an install option? You can keep using Clipverti in this browser.",
  pwaGotIt: "Got it",
  pwaUpdate: "Update available",
  pwaUpdateDetail: "Close all Clipverti tabs and reopen when you’re ready.",
  pwaDismiss: "Dismiss",
  pwaOfflineTitle: "You’re offline",
  pwaOfflineDetail:
    "Connect to the internet to sign in, load projects, upload videos or process clips.",
  pwaRetry: "Try again",
  productName: "Clipverti",
  loginTitle: "Welcome to Clipverti",
  loginSubtitle: "Sign in or create your account.",
  loginIntro: "Your next great clip starts here.",
  loginWorkspace: "Sign in to your workspace.",
  loginEmail: "Email address",
  loginEmailPlaceholder: "you@example.com",
  loginSend: "Email me a sign-in code",
  loginSending: "Sending your code…",
  loginNoPassword: "No password needed.",
  loginCheck: "Check your email",
  loginCodePrompt: "Enter the six-digit code we sent you.",
  loginCodeLabel: "Sign-in code",
  loginContinue: "Continue",
  loginVerifying: "Checking your code…",
  loginChangeEmail: "Use a different email",
  loginResend: "Send another code",
  loginResendWait: (seconds: number) => `Send another code in ${seconds}s`,
  loginRateWait: (seconds: number) =>
    `Please wait ${seconds} seconds before trying again.`,
  loginHelp: "Help",
  loginSuccess: "You’re signed in.",
  loginSessionDetail: "Your sign-in is ready for this device.",
  loginSignOut: "Sign out",
  loginSigningOut: "Signing out…",
  stepUpload: "Upload",
  stepPlatforms: "Pick platforms",
  stepReview: "Review and download",
  stepProgress: "Your progress",
  dropzoneLabel: "Choose your video",
  dropzoneDesktopTitle: "Drop your video here",
  dropzoneMobileTitle: "Start with your video",
  dropzoneDesktopHint:
    "Drag a video into this space, or choose it from your files.",
  dropzoneMobileHint: "Choose a video from your library or files.",
  dropzoneChoose: "Choose a video",
  dropzoneBusy: "Preparing your video…",
  dropzoneNext: "Your next step: choose where to share it.",
  uiClose: "Close",
  uiNotifications: "Notifications",
  uiCloseToast: "Close toast",
  serviceUnavailable: "The service is not ready. Please try again later.",
  uiPreviousSlide: "Previous slide",
  uiCarousel: "carousel",
  themeControlLabel: (choice: string) => `Appearance: ${choice}`,
  uiSlide: "slide",
  uiNextSlide: "Next slide",
  shellHome: "Clipverti home",
  shellWorkspace: "Workspace",
  shellNewProject: "New project",
  shellNewShort: "New",
  shellProjects: "Projects",
  shellCredits: "Credits",
  shellAccount: "Account",
  shellYourAccount: "Your account",
  shellBuyCredits: "Buy credits",
  shellCreditBalance: (credits: number) =>
    `${new Intl.NumberFormat(EN_LOCALE).format(credits)} ${credits === 1 ? "credit" : "credits"}`,
  shellLoadingCredits: "Loading credits",
  shellBalanceUnavailable: "Credits balance unavailable",
  shellSignOut: "Sign out",
  shellSigningOut: "Signing out…",
  shellSignOutFailed: "We couldn't sign you out. Please try again.",
  shellRetry: "Try again",
  shellSkip: "Skip to content",
  shellPageActions: "Page actions",
  loginTheme: "Appearance",
  themeSystem: "System",
  themeLight: "Light",
  themeDark: "Dark",
  authSent: "Check your email for your sign-in code.",
  authInvalid:
    "That code is incorrect or has expired. Please try again or request a new code.",
  uploadConnection: "Check your connection and try resuming your upload.",
  probeInvalid:
    "We could not read a video in this file. Choose a playable MP4 or MOV video and try again.",
  probeTooLong:
    "This video is longer than 90 minutes. Trim it or choose a shorter video.",
  probeChanged:
    "The uploaded file changed or is incomplete. Remove it and upload the same video again.",
  probeUnavailable:
    "We could not check your video right now. Your video has not been accepted for processing. Please try again later.",
  uploadOneFile: "Choose one video at a time.",
  uploadTooLarge: "This video is over 5 GB. Choose a smaller video.",
  uploadLimits:
    "MP4 or MOV · up to 5 GB. Videos are checked before processing.",
  uploadReselect: "Choose the same video",
  uploadRemoveFirst: "Remove the saved upload before choosing another video.",
  uploadCancelFailed:
    "We could not remove this upload. Keep this page open and try again before choosing another video.",
  uploadRestoring: "Looking for saved upload progress…",
  uploadProgressLabel: "Video upload progress",
  uploadKeepOpen:
    "Keep this page open until your video finishes uploading. Your browser may pause uploads when you switch apps or lock your screen.",
  uploadPauseAction: "Pause upload",
  uploadResumeAction: "Resume upload",
  uploadResumeHint: "Choose the same video to continue from saved progress.",
  uploadRemoving: "Removing upload…",
  uploadRemoveAction: "Remove upload",
  uploadAccountChanged:
    "Sign in to the account that started this upload, then resume it.",
  uploadFileMismatch: "Choose the same video to resume this upload.",
  uploadProgressStorage:
    "Your browser could not save upload progress. Check available storage or try an up-to-date browser.",
  uploadAlreadyOpen:
    "This upload is already open. Continue there, or close it before resuming here.",
  uploadPaused: "Your upload is paused. You can resume it with the same video.",
  uploadReplyInvalid:
    "We could not confirm the upload response. Please try resuming your upload.",
  uploadCheckingSelectedFile: "Checking the selected video…",
  uploadSending: "Uploading your video…",
  uploadWaitingConnection: "Waiting for your connection…",
  uploadReconnecting: "Reconnecting your upload…",
  uploadPartsTransferred:
    "Your video has been transferred and is waiting to be checked.",
  uploadUnavailable:
    "Video upload is unavailable right now. Please try again shortly.",
  uploadInput: "Choose an MP4 or MOV video up to 5 GB, then try again.",
  uploadRate: "Please wait before starting or resuming another upload.",
  uploadUncertain:
    "This upload could not be started safely. Choose the video again to start a new upload.",
  uploadInitializing:
    "Your upload is being prepared. Please try again shortly.",
  uploadActiveLimit:
    "You already have several uploads in progress. Finish one before starting another.",
  uploadConflict:
    "This upload belongs to a different file. Choose the video again to start a new upload.",
  uploadExpired:
    "This upload has expired. Choose the video again to start a new upload.",
  authUnavailable:
    "Sign-in is unavailable right now. Please try again shortly.",
  authInput: "Please check your email address or six-digit code.",
  authOrigin: "Please sign in from the app and try again.",
  authRate: "Please wait before trying again.",
  authEmailSubject: "Your Clipverti sign-in code",
  authEmailText: (code: string) =>
    `Your Clipverti sign-in code is ${code}. It expires in 10 minutes. If you did not request this code, you can ignore this email.`,
} as const;
export function t<K extends keyof typeof en>(key: K): (typeof en)[K] {
  return en[key];
}
