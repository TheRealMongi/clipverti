"""Count pinned GPT-OSS tokens locally; never sends data over the network."""
import hashlib
import json
from pathlib import Path
import sys
from tokenizers import Tokenizer

path = Path(__file__).resolve().parents[1] / '.model-cache/selection/tokenizer.json'
expected = '0614fe83cadab421296e664e1f48f4261fa8fef6e03e63bb75c20f38e37d07d3'
if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
    raise ValueError('Selection tokenizer checksum differs')
tokenizer = Tokenizer.from_file(str(path))
texts = json.load(sys.stdin)
if not isinstance(texts, list) or any(not isinstance(text, str) for text in texts):
    raise ValueError('Expected an array of request JSON strings')
print(json.dumps([len(tokenizer.encode(text, add_special_tokens=False).ids) for text in texts]))
