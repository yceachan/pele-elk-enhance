default:
    @just --list

# Bump the version on main and push the release commit and tag together.
release version="patch":
    #!/usr/bin/env bash
    set -euo pipefail
    [[ $(git branch --show-current) == main && -z $(git status --porcelain) ]] || {
        echo "Start a release from a clean main branch." >&2
        exit 1
    }
    tag=$(npm version {{quote(version)}} -m "Release %s")
    git push --atomic origin main "refs/tags/$tag"
