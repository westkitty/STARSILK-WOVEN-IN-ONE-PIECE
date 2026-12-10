"""Validate the application shell and actual static Pages artifact.

The original filename is retained for repository-template continuity. Domain
behavior belongs to the JavaScript tests; these checks do not claim browser QA.
"""

import hashlib
import json
import re
import shutil
import subprocess
import unittest
from functools import lru_cache
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGES = ".github/workflows/pages.yml"
VALIDATE = ".github/workflows/validate.yml"
ISSUES = ".github/ISSUE_TEMPLATE"
REQUIRED_FILES = (
    "README.md", "CONTRIBUTING.md", "SECURITY.md", "PROJECT_STATE.md",
    "FEATURE_MATRIX.md", "EVIDENCE.md", "OPERATIONAL_STATE.md", "LICENSE",
    "STARSILK_WOVEN_IN_ONE_PIECE_bible.md", ".gitignore", ".nojekyll",
    "index.html", "styles.css", "app.js", "package.json", "package-lock.json",
    "src/simulation.js", "src/textile.js", "src/storage.js", "src/audio.js",
    "src/renderer.js", "src/render-resources.js", "src/environments.js", "src/canon.js",
    "scripts/build.mjs", PAGES, VALIDATE,
    ".github/PULL_REQUEST_TEMPLATE.md", ".github/RELEASE_CHECKLIST.md",
    f"{ISSUES}/config.yml", f"{ISSUES}/bug.yml", f"{ISSUES}/feature.yml",
    "docs/DEPLOYMENT.md", "docs/ARCHITECTURE.md", "docs/REFERENCES.md",
)
YAML_FILES = tuple(path for path in REQUIRED_FILES if path.endswith(".yml"))
@lru_cache(maxsize=8)
def module_imports(directory):
    files = sorted(str(path) for path in directory.glob("*.js"))
    if not shutil.which("node") or not (ROOT / "node_modules/esbuild").is_dir():
        raise unittest.SkipTest("Install pinned development dependencies before module validation.")
    result = subprocess.run(["node", "scripts/list-imports.mjs", *files], cwd=ROOT, capture_output=True, text=True)
    if result.returncode:
        raise AssertionError(result.stderr)
    return json.loads(result.stdout)


def imports_in(path):
    return [(None, specifier) for specifier in module_imports(path.parent)[str(path.resolve())]]


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = {}
        self.text = []
        self.import_map = ""
        self.in_import_map = False

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        self.tags.setdefault(tag, []).append(values)
        if tag == "script" and values.get("type") == "importmap":
            self.in_import_map = True

    def handle_endtag(self, tag):
        if tag == "script":
            self.in_import_map = False

    def handle_data(self, data):
        self.text.append(data)
        if self.in_import_map:
            self.import_map += data


class ApplicationTests(unittest.TestCase):
    def parse_page(self):
        page = PageParser()
        page.feed((ROOT / "index.html").read_text(encoding="utf-8"))
        return page

    def test_required_project_files(self):
        for path in REQUIRED_FILES:
            with self.subTest(path=path):
                self.assertTrue((ROOT / path).is_file(), path)

    def test_application_landmarks_and_accessible_scene(self):
        page = self.parse_page()
        self.assertEqual(len(page.tags.get("main", [])), 1)
        self.assertTrue(any("width=device-width" in tag.get("content", "") for tag in page.tags.get("meta", []) if tag.get("name") == "viewport"))
        self.assertIn("STARSILK", " ".join(page.text))
        self.assertIn("Woven in One Piece", " ".join(page.text))
        self.assertTrue(any(tag.get("aria-label") and tag.get("tabindex") == "0" for tag in page.tags.get("canvas", [])))
        self.assertTrue(any(tag.get("aria-label") == "Environments" for tag in page.tags.get("nav", [])))
        self.assertTrue(any(tag.get("role") == "status" and tag.get("aria-live") == "polite" for tag in page.tags.get("div", [])))
        for placeholder in ("<PROJECT_NAME>", "<PROJECT_PURPOSE>", "Static starter preview", "Set up your project"):
            self.assertNotIn(placeholder, " ".join(page.text))

    def test_local_runtime_entrypoints(self):
        page = self.parse_page()
        self.assertTrue(any(tag.get("href") == "./styles.css" for tag in page.tags.get("link", [])))
        self.assertTrue(any(tag.get("type") == "module" and tag.get("src") == "./app.js" for tag in page.tags.get("script", [])))
        imports = json.loads(page.import_map)["imports"]
        self.assertEqual(imports["three"], "./vendor/three.module.js")
        for tag in page.tags.get("script", []):
            if tag.get("src"):
                self.assertTrue(tag["src"].startswith("./"), tag["src"])
        for file in [ROOT / "app.js", *(ROOT / "src").glob("*.js")]:
            for _, specifier in imports_in(file):
                with self.subTest(file=file.name, module=specifier):
                    self.assertFalse(specifier.startswith(("https:", "http:", "//")))
                    if specifier == "three":
                        continue
                    self.assertTrue(specifier.startswith(("./", "../")))
                    target = (file.parent / specifier).resolve()
                    self.assertTrue(target.is_relative_to(ROOT))
                    if target.parent.name != "vendor":
                        self.assertTrue(target.is_file(), target)

    def test_pinned_dependency_and_lockfile_match(self):
        package = json.loads((ROOT / "package.json").read_text())
        lock = json.loads((ROOT / "package-lock.json").read_text())
        self.assertEqual(package["name"], "starsilk-woven-in-one-piece")
        self.assertRegex(package["dependencies"]["three"], r"^\d+\.\d+\.\d+$")
        self.assertEqual(package["dependencies"]["three"], lock["packages"]["node_modules/three"]["version"])
        self.assertRegex(package["devDependencies"]["esbuild"], r"^\d+\.\d+\.\d+$")
        self.assertEqual(package["devDependencies"]["esbuild"], lock["packages"]["node_modules/esbuild"]["version"])
        self.assertEqual(package["type"], "module")
        self.assertIn("node --test", package["scripts"]["test"])

    def test_pages_permissions_branch_gate_and_complete_builder(self):
        source = (ROOT / PAGES).read_text(encoding="utf-8")
        for action in ("checkout@v4", "setup-node@v4", "configure-pages@v5", "upload-pages-artifact@v3", "deploy-pages@v4"):
            self.assertIn(f"uses: actions/{action}", source)
        permissions = re.search(r"(?m)^permissions:\n((?:  [^\n]+\n)+)", source)
        self.assertIsNotNone(permissions)
        self.assertEqual(dict(line.strip().split(": ", 1) for line in permissions[1].splitlines()), {"contents": "read", "pages": "write", "id-token": "write"})
        self.assertRegex(source, r"(?m)^    if: .*github\.ref_type == 'branch'.*github\.ref_name == github\.event\.repository\.default_branch")
        self.assertRegex(source, r"(?m)^    needs: build$")
        self.assertIn("npm ci --ignore-scripts", source)
        self.assertIn("npm run validate", source)
        self.assertIn("path: dist-pages", source)
        self.assertNotIn("install -m 0644 index.html styles.css app.js", source)
        validation = (ROOT / VALIDATE).read_text(encoding="utf-8")
        self.assertIn("npm ci --ignore-scripts", validation)
        self.assertIn("npm run validate", validation)

    def test_production_artifact_has_complete_resolvable_local_modules(self):
        if not shutil.which("node") or not (ROOT / "node_modules/three/build/three.module.js").is_file():
            self.skipTest("Install pinned dependencies with npm ci before packaging validation.")
        result = subprocess.run(["node", "scripts/build.mjs"], cwd=ROOT, capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        out = ROOT / "dist-pages"
        self.assertTrue((out / "index.html").is_file())
        self.assertTrue((out / "vendor/THREE-LICENSE.txt").is_file())
        self.assertEqual({item.name for item in out.iterdir()}, {"index.html", "styles.css", "app.js", ".nojekyll", "LICENSE", "src", "vendor", "build.json", "asset-manifest.json"})
        manifest = json.loads((out / "asset-manifest.json").read_text())
        self.assertEqual(manifest["minifier"]["name"], "esbuild")
        self.assertLess(manifest["totalBytes"], manifest["totalSourceBytes"])
        self.assertEqual(sum(item["bytes"] for item in manifest["files"].values()), manifest["totalBytes"])
        for name, asset in manifest["files"].items():
            data = (out / name).read_bytes()
            self.assertEqual(len(data), asset["bytes"])
            self.assertEqual(hashlib.sha256(data).hexdigest(), asset["sha256"])
        for original in [ROOT / "app.js", *(ROOT / "src").glob("*.js")]:
            copied = out / original.relative_to(ROOT)
            asset = manifest["files"][str(original.relative_to(ROOT))]
            self.assertEqual(hashlib.sha256(original.read_bytes()).hexdigest(), asset["sourceSha256"], original.name)
            parsed = subprocess.run(["node", "--check", str(copied)], capture_output=True, text=True)
            self.assertEqual(parsed.returncode, 0, parsed.stderr)
        imports = json.loads(self.parse_page().import_map)["imports"]
        for file in out.rglob("*.js"):
            for _, specifier in imports_in(file):
                with self.subTest(file=str(file.relative_to(out)), module=specifier):
                    target = out / imports[specifier] if specifier in imports else file.parent / specifier
                    self.assertFalse(specifier.startswith(("http:", "https:", "//")))
                    self.assertTrue(target.resolve().is_relative_to(out))
                    self.assertTrue(target.is_file(), target)
        build = json.loads((out / "build.json").read_text())
        self.assertEqual(build["project"], "starsilk-woven-in-one-piece")
        self.assertTrue(build["commit"])

    def test_public_runtime_excludes_private_reference_addresses(self):
        files = [ROOT / "index.html", ROOT / "styles.css", ROOT / "app.js", *(ROOT / "src").glob("*.js")]
        for path in files:
            text = path.read_text(encoding="utf-8")
            with self.subTest(path=path.name):
                self.assertNotRegex(text, r"https?://(?:drive|docs)\.google\.com/")
                self.assertNotRegex(text, r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----")

    def test_yaml_syntax_when_parser_available(self):
        ruby = shutil.which("ruby")
        if ruby is None:
            self.skipTest("Optional Ruby/Psych YAML parser unavailable.")
        probe = subprocess.run([ruby, "-rpsych", "-rjson", "-e", ""], capture_output=True, text=True)
        if probe.returncode != 0:
            self.skipTest("Optional Ruby/Psych YAML parser unavailable.")
        for path in YAML_FILES:
            parsed = subprocess.run([ruby, "-rpsych", "-rjson", "-e", "puts JSON.generate(Psych.safe_load_file(ARGV.fetch(0)))", path], cwd=ROOT, capture_output=True, text=True)
            self.assertEqual(parsed.returncode, 0, parsed.stderr)
            self.assertIsInstance(json.loads(parsed.stdout), dict)


if __name__ == "__main__":
    unittest.main()
