# Changelog

## [0.2.11](https://github.com/gracefullight/pkgs/compare/@gracefullight/biome-plugin@0.2.10...@gracefullight/biome-plugin@0.2.11) (2026-12-21)


### Features

* **biome-plugin:** add no-console-in-test rule reporting only console calls ([#99](https://github.com/gracefullight/pkgs/issues/99)) ([f5d79eb](https://github.com/gracefullight/pkgs/commit/f5d79eb332443f0e910214ebdd4bf91bac9096e6))
* **biome-plugin:** add sensitive-equality test smell rule ([#98](https://github.com/gracefullight/pkgs/issues/98)) ([0c5e84b](https://github.com/gracefullight/pkgs/commit/0c5e84b1f68abe64695151da3f39f74553cfeb9b))
* **biome-plugin:** add sonar assertion, structure and parameterized test rules ([#100](https://github.com/gracefullight/pkgs/issues/100)) ([fa9e1c1](https://github.com/gracefullight/pkgs/commit/fa9e1c12b7874a58523a4241a071698ba998c022))
* **biome-plugin:** add test retry and vi.mock scope rules with playwright built-ins ([#96](https://github.com/gracefullight/pkgs/issues/96)) ([0d9b753](https://github.com/gracefullight/pkgs/commit/0d9b7532a147e112039cdf8b490fd0607c67b47a))

## [0.2.10](https://github.com/gracefullight/pkgs/compare/@gracefullight/biome-plugin@0.2.9...@gracefullight/biome-plugin@0.2.10) (2026-12-20)


### Features

* **biome-plugin:** add opt-in no-reduced-motion rules for JS and CSS ([#93](https://github.com/gracefullight/pkgs/issues/93)) ([414d24b](https://github.com/gracefullight/pkgs/commit/414d24bde6c9813fb7a44f3fe725506b9f474007))

## [0.2.9](https://github.com/gracefullight/pkgs/compare/@gracefullight/biome-plugin@0.2.8...@gracefullight/biome-plugin@0.2.9) (2026-12-20)


### Features

* **biome-plugin:** ship a test-rules preset ([a408528](https://github.com/gracefullight/pkgs/commit/a408528a30811fa71ee7c5947c8bf97c4636cbfe))


### Bug Fixes

* **biome-plugin:** stop garbling the no-assertion message ([2971e8a](https://github.com/gracefullight/pkgs/commit/2971e8aeae8056b66bd2cd10476cf4647ef2e143))

## [0.2.8](https://github.com/gracefullight/pkgs/compare/@gracefullight/biome-plugin@0.2.7...@gracefullight/biome-plugin@0.2.8) (2026-12-20)


### Bug Fixes

* change the license to MITNC-1.0 ([6a0e7df](https://github.com/gracefullight/pkgs/commit/6a0e7df04d75ad115bf4cc2f008b00d906d3ccd5))

## [0.2.7](https://github.com/gracefullight/pkgs/compare/@gracefullight/biome-plugin@0.2.6...@gracefullight/biome-plugin@0.2.7) (2026-12-14)


### Features

* **biome-plugin:** add remaining 6 test-smell GritQL rules ([#85](https://github.com/gracefullight/pkgs/issues/85)) ([8155e07](https://github.com/gracefullight/pkgs/commit/8155e0751a79e954a0d91ba9776110bbc2c02999))

## [0.2.6](https://github.com/gracefullight/pkgs/compare/@gracefullight/biome-plugin@0.2.5...@gracefullight/biome-plugin@0.2.6) (2026-12-09)


### Features

* **biome-plugin:** test-smell GritQL rules + named re-export regression coverage ([#82](https://github.com/gracefullight/pkgs/issues/82)) ([f1cee39](https://github.com/gracefullight/pkgs/commit/f1cee39019aecda112e1c366d476b598293e64bd))

## [0.2.5](https://github.com/gracefullight/pkgs/compare/@gracefullight/biome-plugin@0.2.4...@gracefullight/biome-plugin@0.2.5) (2026-12-03)


### Features

* **biome-plugin:** improve no-relative-imports rule and add debugging docs ([a658e1f](https://github.com/gracefullight/pkgs/commit/a658e1f47fd4c0ef0a95753d912c3793e41c92e3))
* introduce biome-plugin with a `no-relative-imports` GritQL rule and its associated tests and documentation ([055d0e9](https://github.com/gracefullight/pkgs/commit/055d0e93c3eb5ffef950f7e11b6ded0198061160))


### Bug Fixes

* apply consistent code formatting and update various package configurations and tools across the monorepo ([7783641](https://github.com/gracefullight/pkgs/commit/7783641e0b3a8c9de191441c4f05bb3070af4e69))
* **biome-plugin:** use GritQL includes syntax for biome 2.4.x compat ([7f8b5e9](https://github.com/gracefullight/pkgs/commit/7f8b5e99d71753ee91bd3d03ff94a0a8e59a8bed))
* correct Biome plugin path ([30d62bb](https://github.com/gracefullight/pkgs/commit/30d62bbd301f53fad971d6e04cdf898430e682aa))
* resolve 9 lint issues including auto-fixable code style and type safety ([b21a32c](https://github.com/gracefullight/pkgs/commit/b21a32c0dc0455393f88ac159e9a2d41f0c6b959))


### Performance Improvements

* **biome-plugin:** use the installed binary in tests ([7423a71](https://github.com/gracefullight/pkgs/commit/7423a71fadadb51673da19c8c7f3ac451b552f06))

## 0.2.4 (2026-10-03)

- Run tests against the installed Biome binary.
- Update dependencies to current compatible stable versions.

## [0.2.3](https://github.com/gracefullight/pkgs/compare/@gracefullight/biome-plugin@0.2.2...@gracefullight/biome-plugin@0.2.3) (2026-03-29)


### Bug Fixes

* **biome-plugin:** use GritQL includes syntax for biome 2.4.x compat ([7f8b5e9](https://github.com/gracefullight/pkgs/commit/7f8b5e99d71753ee91bd3d03ff94a0a8e59a8bed))

## [0.2.2](https://github.com/gracefullight/pkgs/compare/@gracefullight/biome-plugin@0.2.1...@gracefullight/biome-plugin@0.2.2) (2026-01-22)


### Bug Fixes

* resolve 9 lint issues including auto-fixable code style and type safety ([b21a32c](https://github.com/gracefullight/pkgs/commit/b21a32c0dc0455393f88ac159e9a2d41f0c6b959))

## [0.2.1](https://github.com/gracefullight/pkgs/compare/@gracefullight/biome-plugin@0.2.0...@gracefullight/biome-plugin@0.2.1) (2026-01-22)


### Features

* **biome-plugin:** improve no-relative-imports rule and add debugging docs ([a658e1f](https://github.com/gracefullight/pkgs/commit/a658e1f47fd4c0ef0a95753d912c3793e41c92e3))
* introduce biome-plugin with a `no-relative-imports` GritQL rule and its associated tests and documentation ([055d0e9](https://github.com/gracefullight/pkgs/commit/055d0e93c3eb5ffef950f7e11b6ded0198061160))


### Bug Fixes

* apply consistent code formatting and update various package configurations and tools across the monorepo ([7783641](https://github.com/gracefullight/pkgs/commit/7783641e0b3a8c9de191441c4f05bb3070af4e69))
* correct Biome plugin path ([30d62bb](https://github.com/gracefullight/pkgs/commit/30d62bbd301f53fad971d6e04cdf898430e682aa))

## [0.2.0](https://github.com/gracefullight/pkgs/compare/@gracefullight/biome-plugin@0.1.1...@gracefullight/biome-plugin@0.2.0) (2026-01-22)


### Features

* **biome-plugin:** improve no-relative-imports rule and add debugging docs ([a658e1f](https://github.com/gracefullight/pkgs/commit/a658e1f47fd4c0ef0a95753d912c3793e41c92e3))


### Bug Fixes

* apply consistent code formatting and update various package configurations and tools across the monorepo ([7783641](https://github.com/gracefullight/pkgs/commit/7783641e0b3a8c9de191441c4f05bb3070af4e69))
* correct Biome plugin path ([30d62bb](https://github.com/gracefullight/pkgs/commit/30d62bbd301f53fad971d6e04cdf898430e682aa))

## [0.1.1](https://github.com/gracefullight/pkgs/compare/@gracefullight/biome-plugin@0.1.0...@gracefullight/biome-plugin@0.1.1) (2026-01-21)


### Features

* introduce biome-plugin with a `no-relative-imports` GritQL rule and its associated tests and documentation ([055d0e9](https://github.com/gracefullight/pkgs/commit/055d0e93c3eb5ffef950f7e11b6ded0198061160))

## [0.1.0](https://github.com/gracefullight/pkgs/compare/@gracefullight/biome-plugin@0.0.1...@gracefullight/biome-plugin@0.1.0) (2026-01-21)


### Features

* introduce biome-plugin with a `no-relative-imports` GritQL rule and its associated tests and documentation ([055d0e9](https://github.com/gracefullight/pkgs/commit/055d0e93c3eb5ffef950f7e11b6ded0198061160))
