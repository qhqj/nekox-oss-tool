"""Run python example.py for a public URL. No network or credentials are needed."""
import json
from pathlib import Path
import subprocess


def call(method, config, *, content=None, **options):
    request = dict(version=1, method=method, config=config, **options)
    if content is not None:
        request["size"] = len(content)
    payload = json.dumps(request, ensure_ascii=False).encode("utf-8") + b"\n"
    result = subprocess.run(
        ["node", str(Path(__file__).with_name("cli.mjs"))],
        input=payload + (content or b""), capture_output=True, check=False,
    )
    response = json.loads(result.stdout.decode("utf-8"))
    if not response["ok"]:
        raise RuntimeError(response["error"]["code"])
    return response["data"]


if __name__ == "__main__":
    target = {"region": "oss-cn-hangzhou", "bucket": "example-bucket"}
    print(call("publicUrl", target, key="images/封面 01.png")["publicUrl"])
