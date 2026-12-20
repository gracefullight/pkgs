# @gracefullight/validate-branch

## [1.2.1](https://github.com/gracefullight/pkgs/compare/@gracefullight/validate-branch@1.2.0...@gracefullight/validate-branch@1.2.1) (2026-12-20)


### Bug Fixes

* change the license to MITNC-1.0 ([6a0e7df](https://github.com/gracefullight/pkgs/commit/6a0e7df04d75ad115bf4cc2f008b00d906d3ccd5))

## [1.2.0](https://github.com/gracefullight/pkgs/compare/@gracefullight/validate-branch@1.1.6...@gracefullight/validate-branch@1.2.0) (2026-12-03)


### Features

* add create-fullstack-starter CLI package ([94f462c](https://github.com/gracefullight/pkgs/commit/94f462c7acf4de3077ad65f73bcf7472497bf2be))
* add GitHub Sponsors funding link to npm packages ([c68dfee](https://github.com/gracefullight/pkgs/commit/c68dfeebe02e4b3e2cc2aaaaec525b8037edb6d1))
* **validate-branch:** add preset examples on validation failure ([22a3a68](https://github.com/gracefullight/pkgs/commit/22a3a687b0ee2563dda73b2ae8bdc2de30844887))


### Bug Fixes

* add publishConfig for scoped packages ([579250d](https://github.com/gracefullight/pkgs/commit/579250d9ffc103d474f6c5aac8c4c8ef6e32e2f8))
* apply consistent code formatting and update various package configurations and tools across the monorepo ([7783641](https://github.com/gracefullight/pkgs/commit/7783641e0b3a8c9de191441c4f05bb3070af4e69))
* resolve 9 lint issues including auto-fixable code style and type safety ([b21a32c](https://github.com/gracefullight/pkgs/commit/b21a32c0dc0455393f88ac159e9a2d41f0c6b959))
* resolve TS6 build errors across packages ([3644648](https://github.com/gracefullight/pkgs/commit/36446487995299b19ca4b20b7022fda3be514fe2))
* **validate-branch:** resolve current branch inside git worktrees ([c950db5](https://github.com/gracefullight/pkgs/commit/c950db5a2bac46b7c1c6fb3335a7e4dcd9f73d6f))
* **validate-branch:** resolve repositories from subdirectories ([72e6482](https://github.com/gracefullight/pkgs/commit/72e6482330b84e24e518c42a3c615754781fc978))


### Performance Improvements

* **validate-branch:** read HEAD without isomorphic-git ([6facbf2](https://github.com/gracefullight/pkgs/commit/6facbf2d4dfd69a5480f202b68805dc2d59b419c))

## 1.1.6

### Performance Improvements

* read HEAD directly and drop isomorphic-git, chalk, and commander ([6facbf2](https://github.com/gracefullight/pkgs/commit/6facbf2))

## 1.1.5 (2026-10-03)

- Find Git repositories from subdirectories and resolve relative worktree metadata.
- Read the CLI version from the package manifest.
- Update dependencies to current compatible stable versions.

## [1.1.4](https://github.com/gracefullight/pkgs/compare/@gracefullight/validate-branch@1.1.3...@gracefullight/validate-branch@1.1.4) (2026-07-20)


### Bug Fixes

* **validate-branch:** resolve current branch inside git worktrees ([c950db5](https://github.com/gracefullight/pkgs/commit/c950db5a2bac46b7c1c6fb3335a7e4dcd9f73d6f))

## [1.1.3](https://github.com/gracefullight/pkgs/compare/@gracefullight/validate-branch@1.1.2...@gracefullight/validate-branch@1.1.3) (2026-03-25)


### Bug Fixes

* resolve TS6 build errors across packages ([3644648](https://github.com/gracefullight/pkgs/commit/36446487995299b19ca4b20b7022fda3be514fe2))

## [1.1.2](https://github.com/gracefullight/pkgs/compare/@gracefullight/validate-branch@1.1.1...@gracefullight/validate-branch@1.1.2) (2026-01-22)


### Bug Fixes

* resolve 9 lint issues including auto-fixable code style and type safety ([b21a32c](https://github.com/gracefullight/pkgs/commit/b21a32c0dc0455393f88ac159e9a2d41f0c6b959))

## [1.1.1](https://github.com/gracefullight/pkgs/compare/@gracefullight/validate-branch@1.1.0...@gracefullight/validate-branch@1.1.1) (2026-01-22)


### Bug Fixes

* apply consistent code formatting and update various package configurations and tools across the monorepo ([7783641](https://github.com/gracefullight/pkgs/commit/7783641e0b3a8c9de191441c4f05bb3070af4e69))

## [1.1.0](https://github.com/gracefullight/pkgs/compare/@gracefullight/validate-branch@1.0.1...@gracefullight/validate-branch@1.1.0) (2026-01-14)


### Features

* add create-fullstack-starter CLI package ([94f462c](https://github.com/gracefullight/pkgs/commit/94f462c7acf4de3077ad65f73bcf7472497bf2be))
* add GitHub Sponsors funding link to npm packages ([c68dfee](https://github.com/gracefullight/pkgs/commit/c68dfeebe02e4b3e2cc2aaaaec525b8037edb6d1))

## 1.0.1

### Patch Changes

- f92a4ad: chore: rename repository from workspace to pkgs

## 1.0.0

### Major Changes

- 6d84317: feat: add preset examples on validation failure

  - Show valid branch name examples when validation fails
  - Display preset-specific examples (gitflow or jira)
  - Improve documentation with detailed preset usage and examples
