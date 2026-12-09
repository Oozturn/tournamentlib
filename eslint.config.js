import { defineConfig } from "eslint/config"
import js from "@eslint/js"
import tseslint from "typescript-eslint"
import sortClassMembers from "eslint-plugin-sort-class-members"
import jest from "eslint-plugin-jest"

// Local rule: caps the share of lines holding a comment in a file. ESLint has no built-in equivalent.
const local = {
  rules: {
    "max-comment-ratio": {
      meta: {
        type: "suggestion",
        schema: [
          {
            type: "object",
            properties: { maxPercent: { type: "number", minimum: 0, maximum: 100 } },
            additionalProperties: false
          }
        ],
        messages: {
          tooMany:
            "{{percent}}% of the file's lines hold a comment ({{count}} of {{total}}), maximum allowed is {{max}}%."
        }
      },
      create(context) {
        const max = context.options[0]?.maxPercent ?? 0
        return {
          Program(node) {
            const { sourceCode } = context
            const commentLines = new Set()
            for (const comment of sourceCode.getAllComments()) {
              for (let line = comment.loc.start.line; line <= comment.loc.end.line; line++) commentLines.add(line)
            }
            const total = sourceCode.lines.filter((line) => line.trim() !== "").length
            const percent = total === 0 ? 0 : (commentLines.size / total) * 100
            if (percent > max) {
              context.report({
                node,
                loc: { line: 1, column: 0 },
                messageId: "tooMany",
                data: { percent: percent.toFixed(1), count: commentLines.size, total, max }
              })
            }
          }
        }
      }
    }
  }
}

export default defineConfig([
  {
    files: ["src/**/*.ts", "tests/**/*.ts"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    plugins: {
      "sort-class-members": sortClassMembers
    },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", ignoreRestSiblings: true }],
      "sort-class-members/sort-class-members": [
        "error",
        {
          order: [
            "[static-properties]",
            "[static-methods]",
            "[properties]",
            "constructor",
            "[abstract-methods]",
            "[public-methods]",
            "[methods]",
            "[conventional-private-methods]"
          ],
          groups: {
            "abstract-methods": [{ type: "method", abstract: true }],
            "public-methods": [{ type: "method", abstract: false, accessibility: "public" }],
            methods: [{ type: "method", abstract: false }]
          },
          accessorPairPositioning: "getThenSet"
        }
      ],
      "lines-between-class-members": [
        "error",
        {
          enforce: [
            { blankLine: "always", prev: "method", next: "method" },
            { blankLine: "always", prev: "method", next: "field" },
            { blankLine: "always", prev: "field", next: "method" }
          ]
        }
      ]
    }
  },
  {
    files: ["tests/**/*.ts"],
    plugins: {
      jest
    },
    rules: {
      "jest/no-conditional-in-test": "error"
    }
  },
  {
    files: ["tests/**/*.mutation.spec.ts"],
    plugins: {
      local
    },
    rules: {
      "local/max-comment-ratio": ["error", { maxPercent: 3 }]
    }
  },
  {
    ignores: ["dist/**", ".stryker-tmp/**"]
  }
])
