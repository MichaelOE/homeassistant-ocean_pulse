"""Package only the independent dashboard domain; reject backend collisions."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib
import json

root = Path(__file__).resolve().parents[1]
component = root / "custom_components/ocean_control_centre"
assert json.loads((component / "manifest.json").read_text())["domain"] == "ocean_control_centre"
assert not (root / "custom_components/ocean_pulse").exists()
assert hashlib.sha256((component / "frontend/ocean-lite.glb").read_bytes()).hexdigest() == "68a822f059c94b247a570d5820518b498074f413c2438066cba19a65880d8639"
out = root / "dist"
out.mkdir(exist_ok=True)
archive_path = out / "ocean-control-centre.zip"
with ZipFile(archive_path, "w", ZIP_DEFLATED) as archive:
    for path in sorted(component.rglob("*")):
        if path.is_file() and "__pycache__" not in path.parts and path.suffix not in (".pyc", ".pyo"):
            archive.write(path, str(path.relative_to(root)))
    for name in ("README.md", "LICENSE", "NOTICE"):
        archive.write(root / name, name)
with ZipFile(archive_path) as archive:
    assert archive.testzip() is None
    assert not any(name.startswith("custom_components/ocean_pulse/") for name in archive.namelist())
(out / "SHA256SUMS").write_text(f"{hashlib.sha256(archive_path.read_bytes()).hexdigest()}  {archive_path.name}\n")
print("Packaged independent Ocean Control Centre; no Ocean Pulse backend files.")
