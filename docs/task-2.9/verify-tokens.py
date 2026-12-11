"""Audit semantic colour pairs using WCAG sRGB relative luminance."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
css = (ROOT / 'apps/web/src/app/tokens.css').read_text()
utilities = (ROOT / 'apps/web/src/app/globals.css').read_text()

def luminance(value):
    value = value.removeprefix('#')
    if len(value) == 3:
        value = ''.join(c * 2 for c in value)
    channels = [int(value[i:i+2], 16) / 255 for i in (0, 2, 4)]
    linear = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return sum(a * b for a, b in zip(linear, (0.2126, 0.7152, 0.0722)))

pairs = [('foreground', 'background'), ('card-foreground', 'card'), ('popover-foreground', 'popover'),
         ('secondary-foreground', 'secondary'), ('accent-foreground', 'accent'),
         ('muted-foreground', 'background'), ('muted-foreground', 'card'),
         ('primary-foreground', 'primary'), ('destructive-foreground', 'destructive'),
         ('success-foreground', 'success'), ('warning-foreground', 'warning'),
         ('success', 'background'), ('success', 'card'), ('warning', 'background'), ('warning', 'card')]
results = []
for selector, body in re.findall(r'(:root|\.dark)\s*\{([^}]+)\}', css):
    tokens = dict(re.findall(r'--([\w-]+):\s*(#[\da-fA-F]+);', body))
    for fg, bg in pairs + [('ring', 'background'), ('ring', 'card'), ('input', 'background'), ('input', 'card')]:
        low, high = sorted((luminance(tokens[fg]), luminance(tokens[bg])))
        ratio = (high + 0.05) / (low + 0.05)
        minimum = 3 if fg in ('ring', 'input') else 4.5
        assert ratio >= minimum, (selector, fg, bg, ratio)
        results.append(dict(theme='light' if selector == ':root' else 'dark', foreground=fg, background=bg,
                            ratio=round(ratio, 4), minimum=minimum))
for name in ('success', 'success-foreground', 'warning', 'warning-foreground', 'switch-off', 'destructive-foreground'):
    assert f'--color-{name}: var(--{name});' in utilities, name
assert '--color-sidebar' not in utilities and '--color-chart-' not in utilities
assert '@import "./tokens.css"' in utilities
receipt = dict(passed=True, pairs=results, utilityMappingsVerified=True,
               scope='Opaque enabled-state token pairs; not a whole-app accessibility certification. Decorative borders and disabled controls are not text.')
(ROOT / 'docs/task-2.9/contrast-checks.json').write_text(json.dumps(receipt, indent=2) + '\n')
print(f'{len(results)} contrast pairs pass; required theme utilities mapped.')
