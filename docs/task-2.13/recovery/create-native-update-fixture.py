"""Create only the owned, generated local lifecycle fixture, independent of cwd."""
from pathlib import Path

repository = Path(__file__).resolve().parents[3]
source = repository / 'apps/web/public/sw.js'
assets = repository / 'apps/web/.open-next/assets'
if not assets.is_dir():
    raise RuntimeError('Native build assets are missing; do not start the server.')
target = assets / '_pwa-native-update.js'
target.write_bytes(source.read_bytes() + b'\n// temporary local lifecycle fixture\n')
print('Temporary native update fixture created.')
