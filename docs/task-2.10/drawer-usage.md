# Modal drawer usage

Use the copied shadcn Drawer without changing its registry behavior. For each modal application composition, explicitly set `<Drawer autoFocus>` so initial keyboard focus moves inside it. Include DrawerTitle/DrawerDescription, a visible DrawerClose action and labelled controls. Verify forward/reverse Tab trapping, Escape and focus return on desktop and phone in both themes. Vaul1.1.2 defaults autoFocus=false; the default is unsuitable for our modal keyboard workflow. Do not substitute programmatic focus in tests for correct composition.

The local verification gallery demonstrates the required public API. Actual editing drawers remain in their scheduled feature tasks.
