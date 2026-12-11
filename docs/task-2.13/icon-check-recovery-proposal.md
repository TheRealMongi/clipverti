# Maskable icon diagnostic correction

The24 static design captures/layout checks pass. A separate extra safe-zone measurement returned passed:false because it transformed the icon’s foreground bounding box with g.getCTM(), which includes the outer SVG-to-viewport scaling, but compared those screen coordinates to centre64/radius51.2 in SVG viewBox units. The resulting962.8 radius is not an icon-size measurement and cannot be used to assess the design.

Prepared correction: normalize the group matrix into the root SVG’s coordinate system with root.getCTM().inverse().multiply(group.getCTM()), then measure the foreground’s conservative bounding-box corners against the root centre64,64 and safe radius51.2. Retain the failed diagnostic as an invalid-units result. No geometry, padding, colour, app code or dependency change is proposed.

After owner approval, run this corrected check once. If it passes and the owner approves the desktop/mobile light/dark designs, implement Task2.13 locally under design-proposal.md. Any actual remaining failure will be reported; no automatic redesign or weakening of the safe-zone criterion. No install/deploy/provider/account/paid authority is inferred.
