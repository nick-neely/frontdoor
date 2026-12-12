import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import jsPlugins from "ultracite/oxlint/js-plugins";
import react from "ultracite/oxlint/react";
import tanstack from "ultracite/oxlint/tanstack";
import tanstackJsPlugins from "ultracite/oxlint/tanstack/js-plugins";
import vitest from "ultracite/oxlint/vitest";

import {
  agentToolingIgnorePatterns,
  vendoredToolingIgnorePatterns,
} from "./agent-tooling.ts";

const selectedPluginNames = new Set(["react-doctor"]);

type PluginEntry = NonNullable<typeof jsPlugins.jsPlugins>[number];

function isBarePluginName(plugin: PluginEntry): plugin is string {
  return typeof plugin === "string";
}

function pluginName(plugin: PluginEntry): string {
  return isBarePluginName(plugin) ? plugin : plugin.name;
}

const selectedJsPlugins = {
  ...jsPlugins,
  jsPlugins: jsPlugins.jsPlugins?.filter((plugin) =>
    selectedPluginNames.has(pluginName(plugin))
  ),
  overrides: jsPlugins.overrides?.map((override) => ({
    ...override,
    rules: Object.fromEntries(
      Object.entries(override.rules ?? {}).filter(([ruleName]) =>
        selectedPluginNames.has(ruleName.split("/")[0] ?? ruleName)
      )
    ),
  })),
  rules: Object.fromEntries(
    Object.entries(jsPlugins.rules ?? {}).filter(([ruleName]) =>
      selectedPluginNames.has(ruleName.split("/")[0] ?? ruleName)
    )
  ),
};

export default defineConfig({
  extends: [
    core,
    react,
    tanstack,
    vitest,
    tanstackJsPlugins,
    selectedJsPlugins,
  ],
  ignorePatterns: [
    ...(core.ignorePatterns ?? []),
    ...agentToolingIgnorePatterns,
    ...vendoredToolingIgnorePatterns,
  ],
  jsPlugins: [
    { name: "anti-slop", specifier: "./tools/oxlint/anti-slop/index.ts" },
  ],
  overrides: [
    {
      // These browser-only JavaScript modules implement the WebGL renderer.
      // Keep the React boundary, gesture controller and simulation in strict
      // TypeScript. The renderer uses packed buffers, local coordinate names
      // and per-frame loops that don't follow React component conventions.
      env: { browser: true },
      files: ["src/prairie/*.js"],
      rules: {
        "anti-slop/no-runtime-typeof": "off",
        "anti-slop/no-shape-in-symbol-names": "off",
        complexity: "off",
        "no-bitwise": "off",
        "no-multi-assign": "off",
        "no-nested-ternary": "off",
        "no-shadow": "off",
        "no-undef": "error",
        "oxc/approx-constant": "off",
        "prefer-destructuring": "off",
        "typescript/no-unsafe-argument": "off",
        "typescript/no-unsafe-assignment": "off",
        "typescript/no-unsafe-call": "off",
        "typescript/no-unsafe-member-access": "off",
        "typescript/no-unsafe-return": "off",
        "typescript/strict-boolean-expressions": "off",
        "unicorn/consistent-function-scoping": "off",
        "unicorn/no-array-for-each": "off",
        "unicorn/no-nested-ternary": "off",
        "unicorn/numeric-separators-style": "off",
      },
    },
    {
      files: ["src/routes/**/*.tsx"],
      rules: {
        "no-use-before-define": "off",
        "react-doctor/only-export-components": "off",
      },
    },
    {
      files: ["src/components/ui/**/*.tsx"],
      rules: { "react-doctor/only-export-components": "off" },
    },
    {
      // An MDX component map is an object of components by definition: it is
      // what `@mdx-js` accepts. Fast Refresh cannot track it, and prose is not
      // something anyone edits expecting state to survive.
      files: ["src/components/mdx-components.tsx"],
      rules: { "react-doctor/only-export-components": "off" },
    },
    {
      // An email template is not a Fast Refresh surface. It is rendered on a
      // server and in `pnpm email`, never in the application, and each file
      // deliberately exports both the component and the sendable form of it so
      // the two cannot describe different mail.
      files: ["src/emails/**/*.tsx"],
      rules: { "react-doctor/only-export-components": "off" },
    },
    {
      files: ["scripts/**/*.mjs"],
      rules: { "anti-slop/no-runtime-typeof": "off" },
    },
    {
      // TanStack Start middleware awaits `next()` to obtain the downstream
      // result and then modifies it. It is a chain continuation, not a Node
      // error-first callback that must be returned immediately.
      files: ["src/start.ts"],
      rules: { "node/callback-return": "off" },
    },
  ],
  rules: {
    "anti-slop/no-chained-type-assertions": "error",
    "anti-slop/no-conditional-empty-object-spread": "error",
    "anti-slop/no-known-value-widening": "error",
    "anti-slop/no-module-mocking": "error",
    "anti-slop/no-object-parameters": "error",
    "anti-slop/no-reflect-apply": "error",
    "anti-slop/no-reflect-get": "error",
    "anti-slop/no-runtime-typeof": ["error", { allowInTypeGuards: true }],
    "anti-slop/no-shape-in-symbol-names": "error",
    "anti-slop/no-unknown-parameters": "error",
    "anti-slop/no-unknown-returns": "error",
    "anti-slop/no-unknown-type-aliases": "error",
    "anti-slop/no-unsafe-dictionary-type": "error",
    "anti-slop/no-widen-then-assert": "error",
    "anti-slop/require-safety-comment-for-type-assertion": "error",
    "func-style": "off",
    "react/function-component-definition": "off",
  },
});
