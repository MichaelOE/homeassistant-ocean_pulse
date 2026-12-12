"""Package built, self-contained distributions; reject incomplete bundles."""
import hashlib
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
component = root / "custom_components/ocean_pulse"
frontend = component / "frontend"
for name in ("ocean-control-centre.js", "ocean-styles.js", "ocean-renderer.js", "ocean-lite.glb", "demo.html", "ASSET-NOTICES.md", "THREE-LICENSE.txt", "MODEL-CC-BY-4.0.txt", "MODEL-SOFTWARE-MIT.txt"):
    if not (frontend / name).is_file():
        raise SystemExit(f"Missing built asset: {name}")
if hashlib.sha256((frontend / "ocean-lite.glb").read_bytes()).hexdigest() != "99a22290fe9f388a4b93ed7f2930d18252cd1b56baad94fe4f191950151e619e":
    raise SystemExit("Model checksum mismatch")
out = root / "dist"
out.mkdir(exist_ok=True)
for name, base, prefix in (("ocean-control-centre-integration.zip", component, "custom_components/ocean_pulse"), ("ocean-control-centre-standalone.zip", frontend, "ocean-control-centre")):
    with ZipFile(out / name, "w", ZIP_DEFLATED) as archive:
        for path in sorted(base.rglob("*")):
            if path.is_file() and "__pycache__" not in path.parts and path.suffix not in (".pyc", ".pyo"):
                archive.write(path, str(Path(prefix) / path.relative_to(base)))
        for name in ("README.md", "AGENTS.md", "LICENSE", "NOTICE"):
            archive.write(root / name, name)
        for doc in ("ocean-control-centre-testing.md", "ocean-control-centre.md", "releasing.md", "ocean-control-centre-checklist.md"):
            archive.write(root / "docs" / doc, "docs/" + doc)
(out / "SHA256SUMS").write_text("".join(f"{hashlib.sha256(path.read_bytes()).hexdigest()}  {path.name}\n" for path in sorted(out.glob("*.zip"))))
print("Packaged standalone preview and integration in dist/")
