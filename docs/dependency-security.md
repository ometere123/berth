# Runner dependency security

## Changes

The initial audit of `apps/runner/requirements.lock` found 71 known findings in
four pinned packages. The runner now uses FastAPI 0.168.1, Starlette 1.10.0,
cryptography 51.0.1, OR-Tools 9.15.6755, protobuf 6.33.6, and Pillow 13.0.0.
The selected versions resolve together on Python 3.12. The build also installs
pip 26.3.1 before resolving runtime dependencies.

OpenMinion 0.1.27's published wheel metadata requires `Pillow<13`, while all
current Pillow 12.3.0 findings are fixed in 13.0.0. BERTH therefore applies a
metadata-only patch to the pinned official wheel. The installer verifies the
PyPI-published hash against a repository-pinned SHA-256, changes only the
Pillow metadata upper bound to `<14`, regenerates wheel `RECORD`, and uses fixed
ZIP timestamps. OpenMinion Python source files are unchanged. The patch is
deliberately visible in `apps/runner/patch_openminion_wheel.py`; it is not a
claim that upstream OpenMinion has changed its Pillow compatibility range.

Pinned upstream wheel SHA-256:

```text
801da1b7e78a13567b96212af613e6bae7441a049cee6b501a29601c1dffc1d2
```

Deterministically patched wheel SHA-256 (Python 3.12 build):

```text
db78b7652ee74777d6dfd7848d29fd8264b13feeac02324851d1e89f2c35b385
```

## Verification

The clean Python 3.12.14 environment installed through
`apps/runner/install_runtime.sh`. The OpenMinion image normalization checks
exercise a valid PNG and invalid data with Pillow 13. All 28 core Python tests
and 22 runner tests passed. `pip-audit --strict` reported no known
vulnerabilities and `pip check` reported no broken requirements. The complete
stdout is retained in `evidence/local/`.

The patch does not enable image or multimodal inference. It validates the SDK's
existing local image normalizer against the security-fixed dependency version.
